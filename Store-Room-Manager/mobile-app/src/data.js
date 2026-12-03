import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { supabase } from './supabase';

export const FDEF = {
  manualQty: true, requirePurpose: false, employeeSeeStock: true, employeeStockIn: false,
  tasks: true, performance: true,
};
export const FLABEL = {
  manualQty: 'Staff can type a quantity (not only + / −)',
  requirePurpose: 'Require a “what is it for” note when taking items',
  employeeSeeStock: 'Employees can see stock levels',
  employeeStockIn: 'Employees can record stock in',
  tasks: 'Jobs and live team board',
  performance: 'Performance tracking',
};
export const CATS = ['Grocery', 'Stationery', 'Cleaning', 'Other'];
export const STATUS_PRESETS = ['Available', 'Cleaning', 'Logistics / delivery', 'Restocking', 'On break', 'Meeting'];

const Ctx = createContext(null);
export const useData = () => useContext(Ctx);

const EMPTY = { profiles: [], items: [], locations: [], tasks: [], tx: [], stockRows: [], settings: { features: {}, links: [] } };

export function DataProvider({ session, children }) {
  const [d, setD] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);
  const timer = useRef(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (busy.current) { clearTimeout(timer.current); timer.current = setTimeout(load, 500); return; }
    busy.current = true;
    try {
      const since = new Date(Date.now() - 90 * 864e5).toISOString();
      const r = await Promise.all([
        supabase.from('profiles').select('*').order('name'),
        supabase.from('items').select('*').eq('active', true).order('name'),
        supabase.from('locations').select('*').order('sort').order('name'),
        supabase.from('tasks').select('*').order('created_at', { ascending: false }).limit(1000),
        supabase.from('tx').select('*, tx_lines(item_id, qty)').gte('at', since).order('at', { ascending: false }).limit(5000),
        supabase.from('stock').select('*'),
        supabase.from('settings').select('*').eq('id', 1).maybeSingle(),
      ]);
      const bad = r.find((x) => x.error);
      setError(bad ? bad.error.message : null);
      setD({
        profiles: r[0].data || [], items: r[1].data || [], locations: r[2].data || [], tasks: r[3].data || [],
        tx: r[4].data || [], stockRows: r[5].data || [], settings: r[6].data || { features: {}, links: [] },
      });
      setLoaded(true);
    } catch (e) {
      setError(String(e?.message || e));
      setLoaded(true);
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel('store-changes')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => {
        clearTimeout(timer.current);
        timer.current = setTimeout(load, 400);
      })
      .subscribe();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') load(); });
    return () => { supabase.removeChannel(ch); sub.remove(); clearTimeout(timer.current); };
  }, [load]);

  const value = useMemo(() => {
    const me = d.profiles.find((p) => p.id === session.user.id) || null;
    const features = { ...FDEF, ...(d.settings.features || {}) };
    const stock = {};
    for (const r of d.stockRows) {
      stock[r.item_id] = stock[r.item_id] || {};
      stock[r.item_id][r.location_id] = Number(r.qty) || 0;
    }
    const total = (itemId) => Object.values(stock[itemId] || {}).reduce((a, b) => a + b, 0);
    const level = (it, n) => (n <= 0 ? ['Out', 'out'] : n <= (Number(it.min_qty) || 0) ? ['Low', 'low'] : ['OK', 'ok']);

    // Run a database call, show a friendly message on failure, refresh after success.
    const run = async (promise, okMsg) => {
      const { error: e } = await promise;
      if (e) { Alert.alert('Could not save', e.message); return false; }
      load();
      return true;
    };
    const teamOf = (u) => d.profiles.filter((p) =>
      p.active && p.id !== u.id && p.role !== 'pending' &&
      (u.role === 'admin' ? p.role !== 'admin' : p.supervisor_id === u.id));

    return {
      ...d, loaded, error, me, features, stock, total, level, reload: load, teamOf,
      feat: (k) => features[k],
      person: (id) => d.profiles.find((p) => p.id === id),
      nameOf: (id) => d.profiles.find((p) => p.id === id)?.name || 'Unknown',
      itemOf: (id) => d.items.find((i) => i.id === id),
      locName: (id) => d.locations.find((l) => l.id === id)?.name || '—',
      recordTx: (type, locationId, note, lines) =>
        run(supabase.rpc('record_tx', {
          p_type: type, p_location: locationId, p_note: note || '',
          p_lines: lines.map((l) => ({ item_id: l.itemId, qty: l.qty })),
        })),
      setStatus: (userId, status) => run(supabase.rpc('set_status', { p_user: userId, p_status: status })),
      taskProgress: (id, action) => run(supabase.rpc('task_progress', { p_id: id, p_action: action })),
      updateMyProfile: (name, photo) => run(supabase.rpc('update_my_profile', { p_name: name, p_photo: photo })),
      save: (table, row) => run(row.id ? supabase.from(table).update(row).eq('id', row.id) : supabase.from(table).insert(row)),
      remove: (table, id) => run(supabase.from(table).delete().eq('id', id)),
      saveSettings: (patch) => run(supabase.from('settings').update(patch).eq('id', 1)),
      run,
    };
  }, [d, loaded, error, session.user.id, load]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
