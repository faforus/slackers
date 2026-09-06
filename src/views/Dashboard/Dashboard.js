import { Alert, FlatList, Pressable, RefreshControl, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import AppBar from 'components/AppBar'
import Button from 'components/Button'
import EmptyState from 'components/EmptyState'
import Loading from 'components/Loading'
import Screen from 'components/Screen'
import Text from 'components/Text'
import useAuthStore, { useCurrentEmail } from 'api/auth'
import { useGroups } from 'api/groups'
import { hitSlops } from 'configs/theme'
import { showErrorToast } from 'lib/toast'
import { t } from 'lib/i18n'

const GroupCard = ({ group, onPress }) => {
  const { theme } = useUnistyles()

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.cardBody}>
        <Text variant='heading' numberOfLines={1}>
          {group.name}
        </Text>
        <Text variant='caption' muted>
          {t('dashboard.memberCount', { count: group.memberCount })}
          {'  ·  '}
          {t('dashboard.openCount', { count: group.openTaskCount })}
        </Text>
      </View>
      <Ionicons
        name='chevron-forward'
        size={20}
        color={theme.$colors.textMuted}
      />
    </Pressable>
  )
}

export default function Dashboard({ navigation }) {
  const { theme } = useUnistyles()
  const email = useCurrentEmail()
  const signOut = useAuthStore(state => state.signOut)
  const { data: groups, isLoading, isRefetching, refetch, error } = useGroups()

  const confirmSignOut = () =>
    Alert.alert(t('dashboard.signOutTitle'), email ?? '', [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('dashboard.signOut'),
        style: 'destructive',
        onPress: () => signOut().catch(err => showErrorToast(err)),
      },
    ])

  const openGroup = group =>
    navigation.navigate('Group', { groupId: group.id, name: group.name })

  return (
    <Screen edges={['top']} padded={false}>
      <AppBar
        title={t('dashboard.title')}
        right={
          <Pressable onPress={confirmSignOut} hitSlop={hitSlops[1]}>
            <Ionicons
              name='log-out-outline'
              size={24}
              color={theme.$colors.textMuted}
            />
          </Pressable>
        }
      />

      {isLoading ? (
        <Loading />
      ) : (
        <FlatList
          data={groups ?? []}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <GroupCard group={item} onPress={() => openGroup(item)} />
          )}
          style={styles.listFlex}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          ListEmptyComponent={
            <EmptyState
              icon='people-outline'
              title={t('dashboard.emptyTitle')}
              message={
                error ? t('toast.loadFailed') : t('dashboard.emptyMessage')
              }
            />
          }
        />
      )}

      <View style={styles.footer}>
        <Button
          title={t('dashboard.newGroup')}
          icon='add'
          onPress={() => navigation.navigate('CreateGroup')}
        />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create(theme => ({
  listFlex: {
    flex: 1,
  },
  list: {
    padding: theme.$space,
    gap: theme.$space * 0.6,
    flexGrow: 1,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: theme.$space * 0.9,
    borderRadius: theme.$radii * 2.4,
    backgroundColor: theme.$colors.surface,
  },
  cardPressed: {
    opacity: 0.7,
  },
  cardBody: {
    flex: 1,
    gap: 3,
  },
  footer: {
    padding: theme.$space,
    paddingTop: theme.$space * 0.5,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.$colors.border,
  },
}))
