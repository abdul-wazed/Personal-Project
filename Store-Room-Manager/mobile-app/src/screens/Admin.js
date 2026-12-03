import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../supabase';
import { FDEF, FLABEL } from '../data';
import { Avatar, Btn, C, Card, Chips, Empty, Field, H, Pill, Row, Sheet, T } from '../ui';
import { ItemForm } from './Stock';

// Returns a small square photo as a data URI, or null.
export async function pickPhoto(useCamera, pauseScanner) {
  const opts = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.25, base64: true };
  try {
    if (useCamera) {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return null;
      pauseScanner && pauseScanner(true);
    }
    const r = useCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets?.[0]?.base64) return null;
    return 'data:image/jpeg;base64,' + r.assets[0].base64;
  } catch (e) {
    Alert.alert('Could not get photo', String(e?.message || e));
    return null;
  } finally {
    pauseScanner && pauseScanner(false);
  }
}

function PersonForm({ D, person, onClose, pauseScanner }) {
  const [f, setF] = useState(null);
  useEffect(() => setF(person ? { ...person, role: person.role === 'pending' ? 'employee' : person.role } : null), [person]);
  if (!person || !f) return null;
  const sups = D.profiles.filter((p) => p.role === 'supervisor' && p.active && p.id !== f.id);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const photo = async (cam) => { const u = await pickPhoto(cam, pauseScanner); if (u) set('photo')(u); };
  const save = async () => {
    const row = { id: f.id, name: (f.name || '').trim(), role: f.role, active: f.active,
      supervisor_id: f.role === 'employee' ? f.supervisor_id || null : null, photo: f.photo || null };
    if (f.id === D.me.id && row.role !== 'admin') { Alert.alert('You cannot remove your own admin role'); return; }
    if (await D.save('profiles', row)) onClose();
  };
  return (
    <Sheet visible onClose={onClose} title={person.role === 'pending' ? 'Approve new person' : 'Edit person'}>
      <Row style={{ marginBottom: 12 }}>
        <Avatar person={f} size={72} />
        <Btn small title="Take photo" onPress={() => photo(true)} />
        <Btn small title="Choose photo" onPress={() => photo(false)} />
      </Row>
      <T mute style={{ marginBottom: 10 }}>{f.email}</T>
      <Field label="Full name" value={f.name} onChangeText={set('name')} />
      <Chips label="Role" value={f.role} onChange={set('role')}
        options={[{ value: 'employee', label: 'Employee' }, { value: 'supervisor', label: 'Supervisor' }, { value: 'admin', label: 'Admin' }]} />
      {f.role === 'employee' ? (
        <Chips label="Supervisor" value={f.supervisor_id || ''} onChange={set('supervisor_id')}
          options={[{ value: '', label: 'None' }, ...sups.map((p) => ({ value: p.id, label: p.name }))]} />
      ) : null}
      <Row wrap={false} style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <T bold>Active (can use the app)</T>
        <Switch value={!!f.active} onValueChange={set('active')} />
      </Row>
      <Btn kind="pri" title={person.role === 'pending' ? 'Approve' : 'Save'} onPress={save} />
    </Sheet>
  );
}

function ImportForm({ D, visible, onClose }) {
  const [txt, setTxt] = useState('');
  const go = async () => {
    const rows = txt.split(/\r?\n/).map((l) => l.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, '')))
      .filter((c) => c[1] && !/^(barcode|ean)$/i.test(c[0]))
      .map((c) => ({ barcode: c[0] || null, name: c[1], category: c[2] || 'Other', unit: c[3] || 'pcs',
        min_qty: Number(c[4]) || 0, supplier: c[5] || null, sku: c[6] || null, active: true }));
    if (!rows.length) { Alert.alert('Nothing to import', 'Each line needs at least a barcode and a name.'); return; }
    const withCode = rows.filter((r) => r.barcode), noCode = rows.filter((r) => !r.barcode);
    let ok = true;
    if (withCode.length) ok = await D.run(supabase.from('items').upsert(withCode, { onConflict: 'barcode' }));
    if (ok && noCode.length) ok = await D.run(supabase.from('items').insert(noCode));
    if (ok) { Alert.alert('Imported', rows.length + ' items'); setTxt(''); onClose(); }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Import items">
      <T mute style={{ marginBottom: 10 }}>
        Paste one item per line: barcode, name, category, unit, minimum, supplier, article no.
        Commas, semicolons or tabs (copied from Excel) all work. Existing barcodes are updated.
      </T>
      <Field multiline value={txt} onChangeText={setTxt} autoCapitalize="none"
        placeholder={'4011231234567, Nitrile gloves L, Cleaning, box, 5, Würth, 0899 470 03'} />
      <Btn kind="pri" title="Import" onPress={go} />
    </Sheet>
  );
}

export function AdminScreen({ D, pauseScanner }) {
  const [person, setPerson] = useState(null);
  const [item, setItem] = useState(null);
  const [imp, setImp] = useState(false);
  const [store, setStore] = useState(D.settings.store_name || '');
  const [loc, setLoc] = useState('');
  const [locEdit, setLocEdit] = useState(null);
  const [link, setLink] = useState({ title: '', url: '' });
  const F = D.features;
  const pending = D.profiles.filter((p) => p.role === 'pending' && p.active);
  const staff = D.profiles.filter((p) => p.role !== 'pending' || !p.active);
  const links = Array.isArray(D.settings.links) ? D.settings.links : [];

  const addLoc = async () => { if (loc.trim() && (await D.save('locations', { name: loc.trim(), sort: D.locations.length }))) setLoc(''); };
  const addLink = async () => {
    const url = link.url.trim();
    if (!link.title.trim() || !/^https?:\/\//i.test(url)) { Alert.alert('Add a name and a web address starting with https://'); return; }
    if (await D.saveSettings({ links: [...links, { title: link.title.trim(), url }] })) setLink({ title: '', url: '' });
  };

  return (
    <View>
      {pending.length ? (
        <Card style={{ borderColor: C.red }}>
          <H size={18}>Waiting for approval ({pending.length})</H>
          {pending.map((p) => (
            <Row key={p.id} wrap={false} style={{ paddingVertical: 6, justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}><T bold>{p.name || '(no name)'}</T><T mute size={13}>{p.email}</T></View>
              <Btn small kind="pri" title="Review" onPress={() => setPerson(p)} />
            </Row>
          ))}
        </Card>
      ) : null}

      <Card>
        <H size={18}>Features</H>
        {Object.keys(FDEF).map((k) => (
          <Row key={k} wrap={false} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
            <T style={{ flex: 1 }}>{FLABEL[k]}</T>
            <Switch value={!!F[k]} onValueChange={(v) => D.saveSettings({ features: { ...F, [k]: v } })} />
          </Row>
        ))}
        <Row wrap={false} style={{ marginTop: 10, alignItems: 'flex-end' }}>
          <Field label="Store name" value={store} onChangeText={setStore} style={{ flex: 1, marginBottom: 0 }} />
          <Btn title="Save" onPress={() => D.saveSettings({ store_name: store.trim() || 'Store Room' })} />
        </Row>
      </Card>

      <Card>
        <H size={18}>Store locations</H>
        {D.locations.map((l) => (
          <Pressable key={l.id} onPress={() => setLocEdit({ ...l })} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
            <T bold>{l.name}</T>
          </Pressable>
        ))}
        <Row wrap={false} style={{ marginTop: 10, alignItems: 'flex-end' }}>
          <Field label="New location" value={loc} onChangeText={setLoc} placeholder="e.g. Level 3 cupboard" style={{ flex: 1, marginBottom: 0 }} />
          <Btn kind="pri" title="Add" onPress={addLoc} />
        </Row>
      </Card>

      <Card>
        <H size={18}>Staff</H>
        <T mute size={13} style={{ marginBottom: 8 }}>New people create their own account in the app, then appear above for approval.</T>
        {staff.map((p) => (
          <Pressable key={p.id} onPress={() => setPerson(p)} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
            <Row wrap={false}>
              <Avatar person={p} />
              <View style={{ flex: 1 }}>
                <T bold>{p.name || p.email}</T>
                <T mute size={13}>{p.role}{p.role === 'employee' && p.supervisor_id ? ' · ' + D.nameOf(p.supervisor_id) : ''}</T>
              </View>
              {p.active ? null : <Pill text="Off" kind="out" />}
            </Row>
          </Pressable>
        ))}
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H size={18} style={{ marginBottom: 0 }}>Items ({D.items.length})</H>
          <Row><Btn small title="Import list" onPress={() => setImp(true)} /><Btn small kind="pri" title="Add item" onPress={() => setItem({})} /></Row>
        </Row>
        {D.items.map((i) => (
          <Pressable key={i.id} onPress={() => setItem(i)} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
            <T bold>{i.name}</T>
            <T mute size={13}>{[i.barcode || 'no barcode', i.category, i.supplier, i.sku && 'art. ' + i.sku].filter(Boolean).join(' · ')}</T>
          </Pressable>
        ))}
        {!D.items.length ? <Empty text="No items yet. Scan a new barcode or import a list." /> : null}
      </Card>

      <Card>
        <H size={18}>Links to other work websites</H>
        {links.map((l, k) => (
          <Row key={k} wrap={false} style={{ paddingVertical: 6, justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}><T bold>{l.title}</T><T mute size={13}>{l.url}</T></View>
            <Btn small title="Remove" onPress={() => D.saveSettings({ links: links.filter((_, j) => j !== k) })} />
          </Row>
        ))}
        <Field label="Name" value={link.title} onChangeText={(v) => setLink((x) => ({ ...x, title: v }))} placeholder="e.g. Shift planner" />
        <Field label="Web address" value={link.url} onChangeText={(v) => setLink((x) => ({ ...x, url: v }))} autoCapitalize="none" keyboardType="url" placeholder="https://" />
        <Btn kind="pri" title="Add link" onPress={addLink} />
      </Card>

      <PersonForm D={D} person={person} onClose={() => setPerson(null)} pauseScanner={pauseScanner} />
      <ItemForm D={D} visible={!!item} item={item && item.id ? item : null} onClose={() => setItem(null)} />
      <ImportForm D={D} visible={imp} onClose={() => setImp(false)} />
      {locEdit ? (
        <Sheet visible onClose={() => setLocEdit(null)} title="Edit location">
          <Field label="Name" value={locEdit.name} onChangeText={(v) => setLocEdit((x) => ({ ...x, name: v }))} />
          <Btn kind="pri" title="Save" onPress={async () => { if (locEdit.name.trim() && (await D.save('locations', { id: locEdit.id, name: locEdit.name.trim() }))) setLocEdit(null); }} />
          <Btn kind="red" title="Delete location" style={{ marginTop: 10 }} onPress={() => Alert.alert('Delete this location?', 'Only possible when no stock movements use it.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: async () => { if (await D.remove('locations', locEdit.id)) setLocEdit(null); } },
          ])} />
        </Sheet>
      ) : null}
    </View>
  );
}

export function LinksScreen({ D }) {
  const links = Array.isArray(D.settings.links) ? D.settings.links : [];
  return (
    <Card>
      <H>Work websites</H>
      {links.length ? links.map((l, k) => (
        <Pressable key={k} onPress={() => WebBrowser.openBrowserAsync(l.url)} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line }}>
          <T bold>{l.title}</T><T mute size={13}>{l.url}</T>
        </Pressable>
      )) : <Empty text={D.me.role === 'admin' ? 'Add links in Admin.' : 'No links yet.'} />}
    </Card>
  );
}

export function ProfileScreen({ D, pauseScanner }) {
  const [name, setName] = useState(D.me.name || '');
  const [photo, setPhoto] = useState(D.me.photo || null);
  const pick = async (cam) => { const u = await pickPhoto(cam, pauseScanner); if (u) setPhoto(u); };
  return (
    <Card>
      <H>My profile</H>
      <Row style={{ marginBottom: 12 }}>
        <Avatar person={{ name, photo }} size={72} />
        <Btn small title="Take photo" onPress={() => pick(true)} />
        <Btn small title="Choose photo" onPress={() => pick(false)} />
      </Row>
      <T mute style={{ marginBottom: 10 }}>{D.me.email} · {D.me.role}</T>
      <Field label="Full name" value={name} onChangeText={setName} />
      <Btn kind="pri" title="Save" onPress={async () => { if (await D.updateMyProfile(name.trim(), photo)) Alert.alert('Saved'); }} />
      <Btn title="Sign out" onPress={() => supabase.auth.signOut()} style={{ marginTop: 12 }} />
    </Card>
  );
}
