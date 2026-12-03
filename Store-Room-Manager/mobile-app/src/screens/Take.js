import React, { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { Btn, C, Card, Chips, Empty, Field, H, Line, Row, T, fmt, s } from '../ui';

export function addLine(setList, itemId, n = 1) {
  setList((L) => {
    const i = L.findIndex((x) => x.itemId === itemId);
    if (i < 0) return [...L, { itemId, qty: n }];
    const c = [...L]; c[i] = { ...c[i], qty: c[i].qty + n }; return c;
  });
}

function Search({ D, onPick }) {
  const [q, setQ] = useState('');
  const k = q.trim().toLowerCase();
  const res = k ? D.items.filter((i) => `${i.name} ${i.barcode || ''} ${i.sku || ''}`.toLowerCase().includes(k)).slice(0, 8) : [];
  return (
    <View>
      <Field label="Find an item without scanning" value={q} onChangeText={setQ} placeholder="Type a name, e.g. coffee" />
      {res.map((i) => (
        <Pressable key={i.id} onPress={() => { onPick(i.id); setQ(''); }}
          style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line, flexDirection: 'row', justifyContent: 'space-between' }}>
          <T bold>{i.name}</T><T mute>{i.category}</T>
        </Pressable>
      ))}
      {k && !res.length ? <T mute>No match</T> : null}
    </View>
  );
}

export default function Basket({ D, mode, list, setList, loc, setLoc, note, setNote }) {
  const [busy, setBusy] = useState(false);
  const out = mode === 'out';
  const units = list.reduce((a, l) => a + l.qty, 0);
  const have = (itemId) => (D.stock[itemId] || {})[loc] || 0;
  const setQty = (i, q) => setList((L) => L.map((l, k) => (k === i ? { ...l, qty: Math.max(1, q) } : l)));
  const removeAt = (i) => setList((L) => L.filter((_, k) => k !== i));

  const doing = D.tasks.find((t) => t.assignee_id === D.me.id && t.status === 'doing');
  const suggestions = [doing && (doing.title + (doing.area ? ' – ' + doing.area : '')),
    D.me.status && D.me.status !== 'Available' ? D.me.status : null].filter(Boolean);

  const submit = async (force) => {
    if (!loc) { Alert.alert('No store location', 'Ask your admin to add a location first.'); return; }
    if (out && D.feat('requirePurpose') && !note.trim()) { Alert.alert('What is it for?', 'Please write what the items are for.'); return; }
    const short = out ? list.filter((l) => have(l.itemId) < l.qty) : [];
    if (short.length && !force) {
      Alert.alert(
        'More than the system shows',
        short.map((l) => D.itemOf(l.itemId)?.name).join(', ') + '. If they really are on the shelf, record it anyway and a supervisor can do a stock count.',
        [{ text: 'Go back', style: 'cancel' }, { text: 'Record anyway', onPress: () => submit(true) }],
      );
      return;
    }
    setBusy(true);
    const ok = await D.recordTx(mode, loc, note, list);
    setBusy(false);
    if (ok) {
      setList([]); setNote('');
      Alert.alert(out ? 'Recorded' : 'Stock added', `${units} item${units === 1 ? '' : 's'} ${out ? 'taken out' : 'added'}. Thank you!`);
    }
  };

  const mine = D.tx.filter((t) => t.type === 'out' && t.by === D.me.id).slice(0, 5);

  return (
    <View>
      <Card>
        <H>{out ? 'Take items' : 'Stock in'}</H>
        <T mute style={{ marginBottom: 12 }}>
          {out ? 'Point the scanner at each item. Move it away and scan again, or press +, to add more of the same.'
               : 'Scan deliveries as you put them on the shelf. Unknown barcodes open the new-item form.'}
        </T>
        <Search D={D} onPick={(id) => addLine(setList, id)} />
        <Line />
        {list.length ? list.map((l, i) => {
          const it = D.itemOf(l.itemId);
          if (!it) return null;
          const h = have(it.id);
          return (
            <View key={l.itemId} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
              <Row wrap={false} style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <T bold>{it.name}</T>
                  <T mute size={13} style={out && h < l.qty ? { color: C.red, fontWeight: '700' } : null}>
                    {h} {it.unit} in {D.locName(loc)}
                  </T>
                </View>
                <Btn small title="Remove" onPress={() => removeAt(i)} />
              </Row>
              <Row style={{ marginTop: 8 }}>
                <Btn title="−" onPress={() => setQty(i, l.qty - 1)} style={{ width: 52 }} />
                {D.feat('manualQty') ? (
                  <TextInput
                    value={String(l.qty)} keyboardType="number-pad"
                    onChangeText={(v) => setQty(i, parseInt(v.replace(/\D/g, ''), 10) || 1)}
                    style={[s.input, { width: 70, textAlign: 'center', fontWeight: '700' }]}
                  />
                ) : <T bold size={20} style={{ width: 50, textAlign: 'center' }}>{l.qty}</T>}
                <Btn title="+" onPress={() => setQty(i, l.qty + 1)} style={{ width: 52 }} />
                <T mute>{it.unit}</T>
              </Row>
            </View>
          );
        }) : <Empty text="Nothing added yet. Scan a barcode or search above." />}

        <View style={{ marginTop: 12 }}>
          <Chips label="Store location" value={loc} onChange={setLoc}
            options={D.locations.map((l) => ({ value: l.id, label: l.name }))} />
          <Field
            label={out ? (D.feat('requirePurpose') ? 'What is it for? (required)' : 'What is it for? (optional)') : 'Supplier / delivery note'}
            value={note} onChangeText={setNote}
            placeholder={out ? 'e.g. Cleaning floor 2, kitchen refill' : 'e.g. Würth order 4471'} />
          {out && suggestions.length ? (
            <Row style={{ marginTop: -4, marginBottom: 12 }}>
              {suggestions.map((x) => <Btn key={x} small title={x} onPress={() => setNote(x)} />)}
            </Row>
          ) : null}
          <Row wrap={false}>
            <Btn title="Clear" onPress={() => setList([])} disabled={!list.length} />
            <Btn kind="pri" style={{ flex: 1 }} disabled={!list.length || busy}
              title={busy ? 'Saving…' : out ? `Confirm take-out (${units})` : `Add to stock (${units})`}
              onPress={() => submit(false)} />
          </Row>
        </View>
      </Card>

      {out ? (
        <Card>
          <H size={18}>Your recent take-outs</H>
          {mine.length ? mine.map((t) => (
            <View key={t.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
              <T bold>{fmt(t.at)} · {D.locName(t.location_id)}</T>
              <T mute>{(t.tx_lines || []).map((l) => `${Number(l.qty)}× ${D.itemOf(l.item_id)?.name || '?'}`).join(', ')}{t.note ? ' — ' + t.note : ''}</T>
            </View>
          )) : <T mute>Nothing yet.</T>}
        </Card>
      ) : null}
    </View>
  );
}
