import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { supabase } from '../supabase';
import { Btn, C, Card, Chips, Field, H, T } from '../ui';

export default function AuthScreen() {
  const [mode, setMode] = useState('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async () => {
    if (!email.trim() || pw.length < 6) { Alert.alert('Check your details', 'Enter your email and a password of at least 6 characters.'); return; }
    setBusy(true);
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) Alert.alert('Could not sign in', error.message);
      } else {
        if (!name.trim()) { Alert.alert('Please enter your full name'); return; }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password: pw, options: { data: { name: name.trim() } },
        });
        if (error) Alert.alert('Could not create account', error.message);
        else if (!data.session) Alert.alert('Check your email', 'Open the confirmation link we sent you, then sign in here.');
      }
    } finally { setBusy(false); }
  };

  const reset = async () => {
    if (!email.trim()) { Alert.alert('Type your email first'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    Alert.alert(error ? 'Could not send' : 'Email sent', error ? error.message : 'Follow the link in the email to set a new password.');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 80 }} keyboardShouldPersistTaps="handled">
        <H size={30}>Store Room</H>
        <T mute style={{ marginBottom: 20 }}>Take items, record stock and see your jobs.</T>
        <Card>
          <Chips value={mode} onChange={setMode}
            options={[{ value: 'in', label: 'Sign in' }, { value: 'up', label: 'New account' }]} />
          {mode === 'up' ? <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" /> : null}
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry autoComplete={mode === 'in' ? 'password' : 'new-password'} />
          <Btn kind="pri" title={busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'} onPress={go} disabled={busy} />
          {mode === 'in' ? <Btn small title="Forgot password?" onPress={reset} style={{ marginTop: 10, borderWidth: 0 }} /> : (
            <T mute size={13} style={{ marginTop: 10 }}>After you create an account, your admin approves it and chooses your role.</T>
          )}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function PendingScreen({ me, onReload }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: 20, justifyContent: 'center' }}>
      <Card>
        <H>{me && !me.active ? 'Account switched off' : 'Waiting for approval'}</H>
        <T mute style={{ marginBottom: 16 }}>
          {me && !me.active
            ? 'Your account has been switched off. Please speak to your admin.'
            : 'Thanks for signing up. Your admin needs to approve your account before you can use the store. Ask them to open Admin in the app.'}
        </T>
        <Btn title="Check again" onPress={onReload} style={{ marginBottom: 10 }} />
        <Btn title="Sign out" onPress={() => supabase.auth.signOut()} />
      </Card>
    </View>
  );
}
