import React, { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { STATUS_PRESETS } from '../data';
import { Avatar, Btn, C, Card, Chips, Empty, Field, H, Pill, Row, Sheet, T, ago, fmt } from '../ui';

function dueOptions() {
  const at = (days, h) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d.toISOString(); };
  const inH = (h) => new Date(Date.now() + h * 3600e3).toISOString();
  return [
    { value: '', label: 'No due time' }, { value: inH(1), label: 'In 1 hour' }, { value: inH(2), label: 'In 2 hours' },
    { value: at(0, 12), label: 'Today 12:00' }, { value: at(0, 16), label: 'Today 16:00' },
    { value: at(1, 10), label: 'Tomorrow 10:00' }, { value: at(1, 16), label: 'Tomorrow 16:00' },
  ];
}

export function JobForm({ D, job, onClose }) {
  const [f, setF] = useState(null);
  const [opts, setOpts] = useState([]);
  useEffect(() => {
    if (job) {
      const o = dueOptions();
      if (job.due && !o.some((x) => x.value === job.due)) o.push({ value: job.due, label: fmt(job.due) });
      setOpts(o);
      setF({ title: '', area: '', note: '', due: '', ...job });
    } else setF(null);
  }, [job]);
  if (!job || !f) return null;
  const team = D.teamOf(D.me);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    if (!f.title.trim() || !f.assignee_id) { Alert.alert('Please write the job and choose who does it'); return; }
    const row = { title: f.title.trim(), area: (f.area || '').trim() || null, assignee_id: f.assignee_id, due: f.due || null, note: (f.note || '').trim() || null };
    if (f.id) row.id = f.id; else { row.created_by = D.me.id; row.status = 'todo'; }
    if (await D.save('tasks', row)) onClose();
  };
  const del = () => Alert.alert('Delete this job?', '', [{ text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { if (await D.remove('tasks', f.id)) onClose(); } }]);
  const recent = [...new Set(D.tasks.map((t) => t.title))].slice(0, 6);
  return (
    <Sheet visible onClose={onClose} title={f.id ? 'Edit job' : 'Assign a job'}>
      <Field label="Job" value={f.title} onChangeText={set('title')} placeholder="e.g. Clean toilets and refill soap" />
      {!f.id && recent.length ? <Row style={{ marginTop: -4, marginBottom: 12 }}>{recent.map((r) => <Btn key={r} small title={r} onPress={() => set('title')(r)} />)}</Row> : null}
      <Field label="Area" value={f.area || ''} onChangeText={set('area')} placeholder="e.g. Floor 1" />
      <Row style={{ marginTop: -4, marginBottom: 12 }}>{D.locations.map((l) => <Btn key={l.id} small title={l.name} onPress={() => set('area')(l.name)} />)}</Row>
      <Chips label="Who does it" value={f.assignee_id} onChange={set('assignee_id')} options={team.map((p) => ({ value: p.id, label: p.name }))} />
      {!team.length ? <T mute style={{ marginBottom: 12 }}>No team members yet. The admin assigns employees to supervisors.</T> : null}
      <Chips label="Due" value={f.due || ''} onChange={set('due')} options={opts} />
      <Field label="Instructions (optional)" value={f.note || ''} onChangeText={set('note')} multiline />
      <Btn kind="pri" title="Save job" onPress={save} />
      {f.id ? <Btn kind="red" title="Delete job" onPress={del} style={{ marginTop: 10 }} /> : null}
    </Sheet>
  );
}

function JobRow({ D, t, mine, onEdit }) {
  const late = t.due && t.status !== 'done' && Date.parse(t.due) < Date.now();
  return (
    <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
      <Row wrap={false} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <T bold>{t.title}</T>
          <T mute size={13}>{[t.area, !mine && D.nameOf(t.assignee_id)].filter(Boolean).join(' · ')}</T>
          {t.due ? <T size={13} style={late ? { color: C.red, fontWeight: '700' } : { color: C.mute }}>Due {fmt(t.due)}{late ? ' – late' : ''}</T> : null}
          {t.note ? <T mute size={13}>{t.note}</T> : null}
        </View>
        {t.status === 'done' ? <Pill text={'Done ' + ago(t.done_at)} kind="ok" /> : t.status === 'doing' ? <Pill text="In progress" kind="low" /> : <Pill text="To do" />}
      </Row>
      <Row style={{ marginTop: 8 }}>
        {mine && t.status === 'todo' ? <Btn small kind="pri" title="Start" onPress={() => D.taskProgress(t.id, 'start')} /> : null}
        {mine && t.status === 'doing' ? <Btn small kind="pri" title="Mark done" onPress={() => D.taskProgress(t.id, 'done')} /> : null}
        {!mine && t.status !== 'done' ? <Btn small title="Edit" onPress={() => onEdit(t)} /> : null}
        {!mine && t.status === 'done' ? (
          <Row>
            <T mute size={13}>Quality:</T>
            {[1, 2, 3, 4, 5].map((r) => (
              <Pressable key={r} onPress={() => D.save('tasks', { id: t.id, rating: r })} hitSlop={6} accessibilityLabel={r + ' stars'}>
                <T size={26} style={{ color: (t.rating || 0) >= r ? C.warn : C.line }}>★</T>
              </Pressable>
            ))}
          </Row>
        ) : null}
      </Row>
    </View>
  );
}

export function StatusSetter({ D, userId, current, onDone }) {
  const [v, setV] = useState('');
  const set = async (x) => { if (x.trim() && (await D.setStatus(userId, x.trim()))) { setV(''); onDone && onDone(); } };
  return (
    <View>
      <T bold size={18} style={{ marginBottom: 8 }}>{current || 'No status yet'}</T>
      <Row style={{ marginBottom: 10 }}>{STATUS_PRESETS.map((p) => <Btn key={p} small title={p} onPress={() => set(p)} />)}</Row>
      <Row wrap={false}>
        <Field value={v} onChangeText={setV} placeholder="Or write it, e.g. Cleaning floor 1" style={{ flex: 1, marginBottom: 0 }} />
        <Btn kind="pri" title="Set" onPress={() => set(v)} />
      </Row>
    </View>
  );
}

export function MyJobsScreen({ D }) {
  const ts = D.tasks
    .filter((t) => t.assignee_id === D.me.id && (t.status !== 'done' || Date.now() - Date.parse(t.done_at) < 864e5))
    .sort((a, b) => (a.status === 'done') - (b.status === 'done') || String(a.due || 'z').localeCompare(String(b.due || 'z')));
  return (
    <View>
      <Card>
        <H size={18}>What are you doing now?</H>
        <T mute size={13} style={{ marginBottom: 8 }}>Your supervisor sees this on the team board.</T>
        <StatusSetter D={D} userId={D.me.id} current={D.me.status} />
      </Card>
      <Card>
        <H>My jobs</H>
        {ts.length ? ts.map((t) => <JobRow key={t.id} D={D} t={t} mine />) : <Empty text="No jobs for you right now." />}
      </Card>
    </View>
  );
}

export function JobsScreen({ D }) {
  const [edit, setEdit] = useState(null);
  const team = new Set(D.teamOf(D.me).map((p) => p.id));
  const ts = D.tasks.filter((t) => D.me.role === 'admin' || team.has(t.assignee_id) || t.created_by === D.me.id);
  const group = (st, title, max = 200) => {
    const r = ts.filter((t) => t.status === st);
    return (
      <Card>
        <H size={18}>{title} <T mute>({r.length})</T></H>
        {r.length ? r.slice(0, max).map((t) => <JobRow key={t.id} D={D} t={t} onEdit={setEdit} />) : <Empty text="None." />}
      </Card>
    );
  };
  return (
    <View>
      <Btn kind="pri" title="Assign a new job" onPress={() => setEdit({})} style={{ marginBottom: 12 }} />
      {group('doing', 'In progress')}
      {group('todo', 'To do')}
      {group('done', 'Done – rate after you check the work', 30)}
      <JobForm D={D} job={edit} onClose={() => setEdit(null)} />
    </View>
  );
}

export function TeamScreen({ D }) {
  const [open, setOpen] = useState(null);
  const [job, setJob] = useState(null);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const team = D.teamOf(D.me);
  const p = open && D.person(open);
  return (
    <View>
      <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <H style={{ marginBottom: 0 }}>Team board</H>
        <Btn small kind="pri" title="Assign a job" onPress={() => setJob({})} />
      </Row>
      {team.length ? team.map((s) => {
        const doing = D.tasks.find((t) => t.assignee_id === s.id && t.status === 'doing');
        const done = D.tasks.filter((t) => t.assignee_id === s.id && t.status === 'done' && Date.parse(t.done_at) >= today).length;
        const waiting = D.tasks.filter((t) => t.assignee_id === s.id && t.status === 'todo').length;
        const st = doing ? doing.title + (doing.area ? ' – ' + doing.area : '') : (s.status || 'No status yet');
        const color = doing || (s.status && !/available|break/i.test(s.status)) ? C.ok : /break/i.test(s.status || '') ? C.warn : C.mute;
        return (
          <Pressable key={s.id} onPress={() => setOpen(s.id)}>
            <Card>
              <Row wrap={false}>
                <Avatar person={s} size={60} />
                <View style={{ flex: 1 }}>
                  <T bold size={18}>{s.name}</T>
                  <T mute size={13}>{done} done today · {waiting} waiting</T>
                </View>
              </Row>
              <View style={{ marginTop: 10, backgroundColor: C.soft, borderRadius: 8, padding: 10, borderLeftWidth: 5, borderLeftColor: color }}>
                <T bold>{st}</T>
                <T mute size={13}>{doing ? 'Started ' + ago(doing.started_at) : s.status_at ? 'Updated ' + ago(s.status_at) : ''}</T>
              </View>
            </Card>
          </Pressable>
        );
      }) : <Card><Empty text={D.me.role === 'supervisor' ? 'No one is assigned to you yet. The admin sets this in Admin > Staff.' : 'No staff yet.'} /></Card>}

      {p ? (
        <Sheet visible onClose={() => setOpen(null)} title={p.name}>
          <Row wrap={false} style={{ marginBottom: 12 }}><Avatar person={p} size={64} /><T mute>{p.status_at ? 'Status updated ' + ago(p.status_at) : ''}</T></Row>
          <H size={16}>Set status</H>
          <StatusSetter D={D} userId={p.id} current={p.status} />
          <H size={16} style={{ marginTop: 16 }}>Open jobs</H>
          {D.tasks.filter((t) => t.assignee_id === p.id && t.status !== 'done').map((t) => (
            <T key={t.id} style={{ paddingVertical: 4 }}>• {t.title} <T mute>({t.status === 'doing' ? 'in progress' : 'to do'}{t.due ? ', due ' + fmt(t.due) : ''})</T></T>
          ))}
          <Btn kind="pri" title={'Assign a job to ' + p.name.split(' ')[0]} style={{ marginTop: 12 }}
            onPress={() => { const id = p.id; setOpen(null); setTimeout(() => setJob({ assignee_id: id }), 450); }} />
        </Sheet>
      ) : null}
      <JobForm D={D} job={job} onClose={() => setJob(null)} />
    </View>
  );
}
