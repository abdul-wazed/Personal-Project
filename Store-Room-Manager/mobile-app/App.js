import 'react-native-url-polyfill/auto';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from './src/supabase';
import { DataProvider, useData } from './src/data';
import { Btn, C, Loading, Sheet, T } from './src/ui';
import Scanner from './src/Scanner';
import AuthScreen, { PendingScreen } from './src/screens/Auth';
import Basket, { addLine } from './src/screens/Take';
import StockScreen, { ItemForm } from './src/screens/Stock';
import { JobsScreen, MyJobsScreen, TeamScreen } from './src/screens/Jobs';
import { PerfScreen, ReportScreen } from './src/screens/Reports';
import { AdminScreen, LinksScreen, ProfileScreen } from './src/screens/Admin';

const SCREENS = {
  take: 'Take', stockin: 'Stock in', stock: 'Stock', team: 'Team', jobs: 'Jobs', myjobs: 'My jobs',
  report: 'Report', perf: 'Performance', admin: 'Admin', links: 'Websites', profile: 'Profile',
};
const ORDER = {
  employee: ['take', 'myjobs', 'stock', 'stockin', 'links', 'profile'],
  supervisor: ['take', 'team', 'stock', 'jobs', 'stockin', 'report', 'perf', 'myjobs', 'links', 'profile'],
  admin: ['take', 'stock', 'team', 'report', 'jobs', 'stockin', 'perf', 'admin', 'links', 'profile'],
};

function allowed(key, me, feat) {
  const mgr = me.role === 'supervisor' || me.role === 'admin';
  switch (key) {
    case 'stockin': return mgr || feat('employeeStockIn');
    case 'stock': return mgr || feat('employeeSeeStock');
    case 'team': case 'jobs': return mgr && feat('tasks');
    case 'myjobs': return feat('tasks');
    case 'perf': return mgr && feat('performance');
    case 'report': return mgr;
    case 'admin': return me.role === 'admin';
    default: return true;
  }
}

export default function App() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={C.dark} />
      {session === undefined ? <Loading /> : !session ? <AuthScreen /> : (
        <DataProvider session={session}><Main /></DataProvider>
      )}
    </SafeAreaProvider>
  );
}

function Main() {
  const D = useData();
  const insets = useSafeAreaInsets();
  const [screen, setScreen] = useState(null);
  const [more, setMore] = useState(false);
  const [cart, setCart] = useState([]);
  const [inList, setInList] = useState([]);
  const [loc, setLoc] = useState(null);
  const [purpose, setPurpose] = useState('');
  const [inNote, setInNote] = useState('');
  const [newItem, setNewItem] = useState(null);
  const [paused, setPaused] = useState(false);
  const screenRef = useRef(null);
  screenRef.current = screen;

  useEffect(() => {
    if (!loc && D.locations.length) setLoc(D.locations[0].id);
  }, [D.locations, loc]);

  const me = D.me;
  const keys = me ? (ORDER[me.role] || ORDER.employee).filter((k) => allowed(k, me, D.feat)) : [];
  const current = keys.includes(screen) ? screen : keys[0];

  const onScan = useCallback((code) => {
    if (!me) return false;
    const c = code.trim();
    const it = D.items.find((i) => i.barcode === c || (i.sku && i.sku.replace(/\s/g, '') === c.replace(/\s/g, '')));
    if (!it) {
      if (me.role !== 'employee') {
        Alert.alert('New barcode', `${c} is not in the catalogue yet.`, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Register item', onPress: () => setNewItem({ barcode: c }) },
        ]);
      } else {
        Alert.alert('Unknown barcode', `${c} is not registered. Ask a supervisor to add it.`);
      }
      return false;
    }
    if (screenRef.current === 'stockin' && allowed('stockin', me, D.feat)) addLine(setInList, it.id);
    else { addLine(setCart, it.id); setScreen('take'); }
    return true;
  }, [D.items, D.feat, me]);

  if (!D.loaded) return <Loading text="Loading the store…" />;
  if (!me) return <Loading text="Setting up your account…" />;
  if (me.role === 'pending' || !me.active) return <PendingScreen me={me} onReload={D.reload} />;

  const tabs = keys.length > 5 ? [...keys.slice(0, 4), 'more'] : keys;
  const go = (k) => { if (k === 'more') setMore(true); else { setScreen(k); setMore(false); } };
  const props = { D, pauseScanner: setPaused };
  const TAB_H = 62 + insets.bottom;

  let body;
  switch (current) {
    case 'take': body = <Basket D={D} mode="out" list={cart} setList={setCart} loc={loc} setLoc={setLoc} note={purpose} setNote={setPurpose} />; break;
    case 'stockin': body = <Basket D={D} mode="in" list={inList} setList={setInList} loc={loc} setLoc={setLoc} note={inNote} setNote={setInNote} />; break;
    case 'stock': body = <StockScreen {...props} />; break;
    case 'team': body = <TeamScreen {...props} />; break;
    case 'jobs': body = <JobsScreen {...props} />; break;
    case 'myjobs': body = <MyJobsScreen {...props} />; break;
    case 'report': body = <ReportScreen {...props} />; break;
    case 'perf': body = <PerfScreen {...props} />; break;
    case 'admin': body = <AdminScreen {...props} />; break;
    case 'links': body = <LinksScreen {...props} />; break;
    default: body = <ProfileScreen {...props} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: C.dark }}>
        <View style={{ paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 19, fontWeight: '700', flex: 1 }} numberOfLines={1}>
            {D.settings.store_name || 'Store Room'}
          </Text>
          <Text style={{ color: '#aeb6bd', fontSize: 13 }}>{me.name} · {me.role}</Text>
        </View>
      </SafeAreaView>
      {D.error ? <T style={{ backgroundColor: C.red, color: '#fff', padding: 8 }}>Connection problem: {D.error}</T> : null}

      <ScrollView key={current} contentContainerStyle={{ padding: 12, paddingBottom: 190 }} keyboardShouldPersistTaps="handled">
        {body}
      </ScrollView>

      <Scanner onScan={onScan} paused={paused} bottom={TAB_H + 10} />

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: TAB_H, paddingBottom: insets.bottom,
        backgroundColor: C.card, borderTopWidth: 1, borderColor: C.line, flexDirection: 'row' }}>
        {tabs.map((k) => {
          const on = k === current || (k === 'more' && !tabs.includes(current));
          const badge = k === 'take' && cart.length ? ` (${cart.reduce((a, l) => a + l.qty, 0)})` : '';
          return (
            <Pressable key={k} onPress={() => go(k)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
              accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <View style={{ backgroundColor: on ? C.dark : 'transparent', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 }}>
                <Text style={{ color: on ? '#fff' : C.mute, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>
                  {k === 'more' ? 'More' : SCREENS[k] + badge}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Sheet visible={more} onClose={() => setMore(false)} title="More">
        {keys.slice(4).map((k) => <Btn key={k} title={SCREENS[k]} onPress={() => go(k)} style={{ marginBottom: 8 }} />)}
      </Sheet>
      <ItemForm D={D} visible={!!newItem} item={newItem} onClose={() => setNewItem(null)} />
    </View>
  );
}
