import React, { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { CATS } from '../data';
import { Btn, C, Card, Chips, Empty, Field, H, Pill, Row, Sheet, T } from '../ui';

export function ItemForm({ D, item, visible, onClose, onSaved }) {
  const [f, setF] = useState({});
  useEffect(() => {
    if (visible) setF({ name: '', barcode: '', sku: '', category: 'Cleaning', unit: 'pcs', supplier: '', ...(item || {}),
      min_qty: String(item?.min_qty ?? 0) });
  }, [visible, item]);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    if (!String(f.name || '').trim()) { Alert.alert('Please enter a name'); return; }
    const bc = String(f.barcode || '').trim() || null;
    if (bc && D.items.some((i) => i.barcode === bc && i.id !== f.id)) { Alert.alert('That barcode is already used by another item'); return; }
    const row = {
      name: f.name.trim(), barcode: bc, sku: String(f.sku || '').trim() || null, category: f.category,
      unit: String(f.unit || 'pcs').trim(), min_qty: Number(f.min_qty) || 0, supplier: String(f.supplier || '').trim() || null,
    };
    if (f.id) row.id = f.id;
    if (await D.save('items', row)) { onClose(); onSaved && onSaved(); }
  };
  const archive = () => Alert.alert('Remove this item?', 'It disappears from lists. Past movements stay in reports.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: async () => { if (await D.save('items', { id: f.id, active: false })) onClose(); } },
  ]);
  const cats = [...new Set([...CATS, ...D.items.map((i) => i.category).filter(Boolean)])];
  return (
    <Sheet visible={visible} onClose={onClose} title={f.id ? 'Edit item' : 'New item'}>
      <Field label="Name" value={f.name} onChangeText={set('name')} placeholder="e.g. Nitrile gloves, size L" />
      <Field label="Barcode (EAN)" value={f.barcode || ''} onChangeText={set('barcode')} autoCapitalize="none" />
      <Field label="Supplier article number" value={f.sku || ''} onChangeText={set('sku')} />
      <Chips label="Category" value={f.category} onChange={set('category')} options={cats.map((c) => ({ value: c, label: c }))} />
      <Row wrap={false}>
        <Field label="Unit" value={f.unit} onChangeText={set('unit')} style={{ flex: 1 }} />
        <Field label="Minimum level" value={f.min_qty} onChangeText={set('min_qty')} keyboardType="number-pad" style={{ flex: 1 }} />
      </Row>
      <Field label="Supplier" value={f.supplier || ''} onChangeText={set('supplier')} placeholder="e.g. Würth" />
      <Btn kind="pri" title="Save item" onPress={save} />
      {f.id ? <Btn kind="red" title="Remove item" onPress={archive} style={{ marginTop: 10 }} /> : null}
    </Sheet>
  );
}

function CountForm({ D, item, onClose }) {
  const [c, setC] = useState({});
  useEffect(() => setC({}), [item]);
  if (!item) return null;
  const save = async () => {
    let n = 0;
    for (const l of D.locations) {
      const raw = c[l.id];
      if (raw === undefined || raw === '') continue;
      const diff = Number(raw) - ((D.stock[item.id] || {})[l.id] || 0);
      if (diff) { if (await D.recordTx('adjust', l.id, 'Stock count', [{ itemId: item.id, qty: diff }])) n++; }
    }
    onClose();
    Alert.alert(n ? 'Stock count saved' : 'No change');
  };
  return (
    <Sheet visible onClose={onClose} title={'Count: ' + item.name}>
      <T mute style={{ marginBottom: 12 }}>Enter what is really on the shelf. Leave a location blank to skip it.</T>
      {D.locations.map((l) => (
        <Field key={l.id} label={`${l.name}  (system: ${(D.stock[item.id] || {})[l.id] || 0})`}
          value={c[l.id] ?? ''} onChangeText={(v) => setC((x) => ({ ...x, [l.id]: v.replace(/[^\d]/g, '') }))} keyboardType="number-pad" />
      ))}
      <Btn kind="pri" title="Save count" onPress={save} />
    </Sheet>
  );
}

export default function StockScreen({ D }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [edit, setEdit] = useState(null);
  const [count, setCount] = useState(null);
  const mgr = D.me.role !== 'employee';
  const k = q.trim().toLowerCase();
  const rows = D.items
    .filter((i) => (!cat || i.category === cat) && (!k || `${i.name} ${i.barcode || ''} ${i.sku || ''}`.toLowerCase().includes(k)))
    .map((i) => ({ i, n: D.total(i.id) }))
    .sort((a, b) => {
      const r = (x) => (x.n <= 0 ? 0 : x.n <= (Number(x.i.min_qty) || 0) ? 1 : 2);
      return r(a) - r(b) || a.i.name.localeCompare(b.i.name);
    });
  const totals = D.items.map((i) => [i, D.total(i.id)]);
  const out = totals.filter(([, n]) => n <= 0).length;
  const low = totals.filter(([i, n]) => n > 0 && n <= (Number(i.min_qty) || 0)).length;

  const Kpi = ({ label, value, alert }) => (
    <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: alert ? C.red : C.line, padding: 12 }}>
      <T mute size={13}>{label}</T>
      <T bold size={28} style={alert ? { color: C.red } : null}>{value}</T>
    </View>
  );

  return (
    <View>
      <Row wrap={false} style={{ marginBottom: 12 }}>
        <Kpi label="Items" value={D.items.length} />
        <Kpi label="Out of stock" value={out} alert={out > 0} />
        <Kpi label="Below min" value={low} alert={low > 0} />
      </Row>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H style={{ marginBottom: 0 }}>Current stock</H>
          {mgr ? <Btn small kind="pri" title="Add item" onPress={() => setEdit({})} /> : null}
        </Row>
        <Field value={q} onChangeText={setQ} placeholder="Search name or barcode" style={{ marginTop: 10 }} />
        <Chips value={cat} onChange={setCat} options={[{ value: '', label: 'All' }, ...CATS.map((c) => ({ value: c, label: c }))]} />
        {rows.length ? rows.map(({ i, n }) => {
          const [lab, kind] = D.level(i, n);
          return (
            <Pressable key={i.id} onPress={mgr ? () => Alert.alert(i.name, 'What do you want to do?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Count stock', onPress: () => setCount(i) },
              { text: 'Edit item', onPress: () => setEdit(i) },
            ]) : undefined}
              style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line, flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <T bold>{i.name}</T>
                <T mute size={13}>{D.locations.map((l) => `${l.name}: ${(D.stock[i.id] || {})[l.id] || 0}`).join('  ·  ')}</T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <T bold size={18}>{n} <T mute size={13}>{i.unit}</T></T>
                <Pill text={lab} kind={kind} />
              </View>
            </Pressable>
          );
        }) : <Empty text="No items match." />}
        {mgr ? <T mute size={13} style={{ marginTop: 10 }}>Tap an item to count it or edit it.</T> : null}
      </Card>
      <ItemForm D={D} visible={!!edit} item={edit && edit.id ? edit : null} onClose={() => setEdit(null)} />
      <CountForm D={D} item={count} onClose={() => setCount(null)} />
    </View>
  );
}
