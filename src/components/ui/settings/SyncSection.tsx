import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { describeSync, normalizeServerUrl } from 'kaori-core';
import { useTheme } from '@/theme';
import { useSync } from '@/providers/SyncProvider';
import { CloudIcon } from '@/assets/icons';
import { Input } from '../primitives/Input';
import { ThemeText } from '../primitives/ThemeText';
import { MenuRow } from '../layout/MenuRow';

/** The sync rows on the profile page: a form to connect, then the state of things. */
export function SyncSection() {
  const { colors } = useTheme();
  const { connection, status, connect, disconnect, syncNow } = useSync();
  const [open, setOpen] = useState(false);
  if (!connection) return null;

  const icon = <CloudIcon size={18} color={colors.ink3} strokeWidth={1.4} />;

  if (!connection.connected) {
    return (
      <>
        <MenuRow
          icon={icon}
          label="connect to your server"
          subtitle="keeps your devices in step"
          onPress={() => setOpen((v) => !v)}
          showChevron={!open}
          paddingHorizontal={0}
          gap={12}
        />
        {open && <ConnectForm initialUrl={connection.url} onConnect={connect} />}
      </>
    );
  }

  return (
    <>
      <MenuRow
        icon={icon}
        label="sync now"
        subtitle={describeSync(status, Date.now())}
        onPress={syncNow}
        paddingHorizontal={0}
        gap={12}
      />
      <MenuRow
        label="disconnect"
        subtitle={connection.url}
        onPress={() => {
          setOpen(false);
          disconnect();
        }}
        paddingHorizontal={0}
      />
    </>
  );
}

function ConnectForm({
  initialUrl,
  onConnect,
}: {
  initialUrl: string;
  onConnect: (url: string, token: string) => Promise<void>;
}) {
  const { colors } = useTheme();
  const [url, setUrl] = useState(initialUrl);
  const [token, setToken] = useState('');
  const address = normalizeServerUrl(url);
  const ready = address !== null && token.trim() !== '';
  const field = {
    borderWidth: 1,
    borderColor: colors.line2,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  };

  return (
    <View className="gap-2.5 py-3.5 border-b border-theme-line">
      <Input
        value={url}
        onChangeText={setUrl}
        placeholder="server address"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        style={field}
      />
      <Input
        value={token}
        onChangeText={setToken}
        placeholder="token"
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        style={field}
      />
      <TouchableOpacity
        onPress={() => address && onConnect(address, token.trim())}
        disabled={!ready}
        activeOpacity={0.7}
        className="self-end px-2 py-1"
        style={{ opacity: ready ? 1 : 0.4 }}
      >
        <ThemeText variant="body" color="amber">
          connect
        </ThemeText>
      </TouchableOpacity>
    </View>
  );
}
