import React, { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import { supabase } from '../supabase';
import { Avatar, Btn, C, Card, Chips, Empty, H, Pill, Row, T, fmt } from '../ui';

const weekStart = (offset) => {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return d;
};

export function ReportScreen({ D }) {
  const [week, setWeek] = useState(0);
  const [tx, setTx] = useState(null);
  const from = weekStart(week), to = new Date(from.getTime() + 7 * 864e5);

  useEffect(() => {
    let live = true;
    setTx(null);
    supabase.from('tx').select('*, tx_lines(item_id, qty)')
      .gte('at', from.toISOString()).lt('at', to.toISOString()).order('at', { ascending: false }).limit(5000)
      .then(({ data }) => { if (live) setTx(data || []); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week, D.tx.length]);

  const m = {};
  for (const t of tx || []) for (const l of t.tx_lines || []) {
    const r = (m[l.item_id] = m[l.item_id] || { in: 0, out: 0, adj: 0 });
    r[t.type === 'out' ? 'out' : t.type === 'in' ? 'in' : 'adj'] += Number(l.qty) || 0;
  }
  const rows = D.items.map((i) => ({ i, ...(m[i.id] || { in: 0, out: 0, adj: 0 }), now: D.total(i.id) }))
    .sort((a, b) => b.out - a.out || a.i.name.localeCompare(b.i.name));
  const per = {};
  for (const t of (tx || []).filter((x) => x.type === 'out')) {
    const p = (per[t.by] = per[t.by] || { n: 0, u: 0 });
    p.n++; p.u += (t.tx_lines || []).reduce((a, l) => a + (Number(l.qty) || 0), 0);
  }
  const label = `${from.toLocaleDateString([], { day: 'numeric', month: 'short' })} – ${new Date(to.getTime() - 864e5).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}`;

  const share = () => {
    const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const csv = [
      `Stock report ${label}`,
      'Item,Category,Barcode,In,Out,Count adjustment,Stock now,Minimum,Status',
      ...rows.map((r) => [r.i.name, r.i.category, r.i.barcode, r.in, r.out, r.adj, r.now, Number(r.i.min_qty) || 0, D.level(r.i, r.now)[0]].map(q).join(',')),
      '', 'Take-outs by person', 'Person,Take-outs,Units',
      ...Object.entries(per).map(([id, p]) => [D.nameOf(id), p.n, p.u].map(q).join(',')),
    ].join('\n');
    Share.share({ title: 'Stock report ' + label, message: csv });
  };

  return (
    <View>
      <Card>
        <H>Weekly stock report</H>
        <Row wrap={false} style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <Btn small title="◀ Earlier" onPress={() => setWeek((w) => w - 1)} />
          <T bold style={{ flex: 1, textAlign: 'center' }}>{week === 0 ? 'This week' : label}</T>
          <Btn small title="Later ▶" onPress={() => setWeek((w) => Math.min(0, w + 1))} disabled={week === 0} />
        </Row>
        {week === 0 ? <T mute size={13} style={{ textAlign: 'center', marginBottom: 8 }}>{label}</T> : null}
        <Btn title="Share report (CSV for Excel, email…)" onPress={share} disabled={!tx} />
      </Card>
      <Card>
        <H size={18}>Items</H>
        {!tx ? <Empty text="Loading…" /> : rows.map((r) => {
          const [lab, kind] = D.level(r.i, r.now);
          return (
            <View key={r.i.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
              <Row wrap={false} style={{ justifyContent: 'space-between' }}>
                <T bold style={{ flex: 1 }}>{r.i.name}</T><Pill text={lab} kind={kind} />
              </Row>
              <T mute size={13}>In {r.in} · Out {r.out}{r.adj ? ` · Count ${r.adj > 0 ? '+' : ''}${r.adj}` : ''} · Now {r.now} {r.i.unit} (min {Number(r.i.min_qty) || 0})</T>
            </View>
          );
        })}
      </Card>
      <Card>
        <H size={18}>Take-outs by person</H>
        {Object.keys(per).length ? Object.entries(per).sort((a, b) => b[1].u - a[1].u).map(([id, p]) => (
          <Row key={id} wrap={false} style={{ paddingVertical: 6, justifyContent: 'space-between' }}>
            <T>{D.nameOf(id)}</T><T bold>{p.n} take-outs · {p.u} units</T>
          </Row>
        )) : <Empty text="None this week." />}
      </Card>
      <Card>
        <H size={18}>Movement log</H>
        {(tx || []).slice(0, 150).map((t) => (
          <View key={t.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
            <Row wrap={false} style={{ justifyContent: 'space-between' }}>
              <T bold style={{ flex: 1 }}>{fmt(t.at)} · {D.nameOf(t.by)}</T>
              <Pill text={t.type === 'out' ? 'Out' : t.type === 'in' ? 'In' : 'Count'} kind={t.type === 'out' ? 'low' : t.type === 'in' ? 'ok' : 'grey'} />
            </Row>
            <T mute size={13}>{D.locName(t.location_id)}: {(t.tx_lines || []).map((l) => `${Number(l.qty)}× ${D.itemOf(l.item_id)?.name || '?'}`).join(', ')}{t.note ? ' — ' + t.note : ''}</T>
          </View>
        ))}
        {tx && !tx.length ? <Empty text="No movements this week." /> : null}
      </Card>
    </View>
  );
}

export function PerfScreen({ D }) {
  const [days, setDays] = useState(7);
  const from = Date.now() - days * 864e5;
  const rows = D.teamOf(D.me).map((s) => {
    const done = D.tasks.filter((t) => t.assignee_id === s.id && t.status === 'done' && Date.parse(t.done_at) >= from);
    const withDue = done.filter((t) => t.due);
    const onTime = withDue.filter((t) => Date.parse(t.done_at) <= Date.parse(t.due)).length;
    const durs = done.filter((t) => t.started_at).map((t) => (Date.parse(t.done_at) - Date.parse(t.started_at)) / 6e4);
    const rated = done.filter((t) => t.rating);
    const takes = D.tx.filter((t) => t.type === 'out' && t.by === s.id && Date.parse(t.at) >= from);
    return {
      s, done: done.length,
      onTime: withDue.length ? Math.round((onTime / withDue.length) * 100) + '%' : '—',
      avg: durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) + ' min' : '—',
      rating: rated.length ? (rated.reduce((a, t) => a + t.rating, 0) / rated.length).toFixed(1) + ' ★' : '—',
      overdue: D.tasks.filter((t) => t.assignee_id === s.id && t.status !== 'done' && t.due && Date.parse(t.due) < Date.now()).length,
      takes: takes.length,
      units: takes.reduce((a, t) => a + (t.tx_lines || []).reduce((b, l) => b + (Number(l.qty) || 0), 0), 0),
      noted: takes.length ? Math.round((takes.filter((t) => t.note).length / takes.length) * 100) + '%' : '—',
    };
  });
  const max = Math.max(1, ...rows.map((r) => r.done));
  const Stat = ({ k, v, bad }) => (
    <View style={{ width: '50%', paddingVertical: 4 }}>
      <T mute size={12}>{k}</T><T bold style={bad ? { color: C.red } : null}>{v}</T>
    </View>
  );
  return (
    <View>
      <Card>
        <H>Performance</H>
        <Chips value={days} onChange={setDays} options={[{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' }]} />
      </Card>
      {rows.length ? rows.map((r) => (
        <Card key={r.s.id}>
          <Row wrap={false} style={{ marginBottom: 8 }}>
            <Avatar person={r.s} />
            <View style={{ flex: 1 }}>
              <T bold>{r.s.name}</T>
              <View style={{ height: 8, backgroundColor: C.soft, borderRadius: 4, marginTop: 6, overflow: 'hidden' }}>
                <View style={{ width: `${(r.done / max) * 100}%`, height: 8, backgroundColor: C.dark }} />
              </View>
            </View>
            <T bold size={22}>{r.done}</T>
          </Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <Stat k="On time" v={r.onTime} /><Stat k="Avg job time" v={r.avg} />
            <Stat k="Quality (your rating)" v={r.rating} /><Stat k="Overdue now" v={r.overdue} bad={r.overdue > 0} />
            <Stat k="Store take-outs" v={`${r.takes} (${r.units} units)`} /><Stat k="Wrote what it was for" v={r.noted} />
          </View>
        </Card>
      )) : <Card><Empty text="No team members." /></Card>}
      <Card>
        <H size={16}>How to read this fairly</H>
        <T mute size={14}>
          Job counts and times depend on job size, so compare people doing similar work. “On time” uses the due time you set.
          “Quality” comes from your star rating after checking finished work, which is usually the most meaningful number for cleaning.
          Use these numbers to start a conversation, not as the only basis for decisions.
        </T>
      </Card>
    </View>
  );
}
