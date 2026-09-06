import { useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import AppBar from 'components/AppBar'
import EmptyState from 'components/EmptyState'
import Loading from 'components/Loading'
import Screen from 'components/Screen'
import Text from 'components/Text'
import TextField from 'components/TextField'
import { hitSlops } from 'configs/theme'
import { priorityKey } from 'configs/tasks'
import { useGroup } from 'api/groups'
import { useMembers } from 'api/members'
import { useCompleteTask, useCreateTask, useTasks } from 'api/tasks'
import { formatDeadline } from 'lib/formatDate'
import { latinize } from 'lib/latinize'
import { showErrorToast } from 'lib/toast'
import { t } from 'lib/i18n'

const TaskRow = ({ task, assigneeEmail, onComplete, onPress }) => {
  const { theme } = useUnistyles()
  const isDone = task.status === 'completed'
  const pKey = priorityKey(task.priority)

  const meta = [
    task.priority !== 2 && t(`task.priority.${pKey}`),
    assigneeEmail,
    formatDeadline(task.currentDeadline),
  ].filter(Boolean)

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <Pressable
        onPress={isDone ? undefined : onComplete}
        hitSlop={hitSlops[1]}
        disabled={isDone}
      >
        <Ionicons
          name={isDone ? 'checkmark-circle' : 'ellipse-outline'}
          size={24}
          color={isDone ? theme.$colors.success : theme.$colors.textMuted}
        />
      </Pressable>

      <View style={styles.rowBody}>
        <Text
          numberOfLines={2}
          style={isDone && styles.doneText}
          color={isDone ? theme.$colors.textMuted : undefined}
        >
          {task.name}
        </Text>

        {(meta.length > 0 || task.status === 'undermined') && (
          <View style={styles.metaLine}>
            {task.status === 'undermined' && (
              <Text variant='caption' color={theme.$colors.danger}>
                {t('group.sentBack')}
              </Text>
            )}
            {meta.length > 0 && (
              <Text
                variant='caption'
                muted
                numberOfLines={1}
                color={pKey === 'high' ? theme.$colors.danger : undefined}
              >
                {meta.join('  ·  ')}
              </Text>
            )}
          </View>
        )}
      </View>

      <Ionicons
        name='chevron-forward'
        size={18}
        color={theme.$colors.textMuted}
      />
    </Pressable>
  )
}

export default function Group({ navigation, route }) {
  const { groupId, name } = route.params
  const { theme } = useUnistyles()

  const { data: group } = useGroup(groupId)
  const { data: members = [] } = useMembers(groupId)
  const { data: tasks, isLoading, isRefetching, refetch } = useTasks(groupId)
  const createTask = useCreateTask()
  const completeTask = useCompleteTask()

  const [title, setTitle] = useState('')
  const [search, setSearch] = useState('')

  const emailById = useMemo(
    () => new Map(members.map(m => [m.userId, m.email])),
    [members],
  )

  const visible = useMemo(() => {
    const list = tasks ?? []
    const q = latinize(search)
    return q ? list.filter(task => task.latinizedName.includes(q)) : list
  }, [tasks, search])

  const addTask = () => {
    const trimmed = title.trim()
    if (!trimmed) return

    createTask.mutate(
      { groupId, name: trimmed },
      {
        onSuccess: () => setTitle(''),
        onError: error => showErrorToast(error, 'group.addTaskFailed'),
      },
    )
  }

  const complete = task =>
    completeTask.mutate(
      { groupId, id: task.id },
      { onError: error => showErrorToast(error, 'group.completeFailed') },
    )

  return (
    <Screen edges={['top']} padded={false}>
      <AppBar
        title={group?.name ?? name}
        onBack={() => navigation.goBack()}
        right={
          <Pressable
            onPress={() =>
              navigation.navigate('GroupMembers', {
                groupId,
                name: group?.name ?? name,
              })
            }
            hitSlop={hitSlops[1]}
          >
            <Ionicons
              name='people-outline'
              size={24}
              color={theme.$colors.textMuted}
            />
          </Pressable>
        }
      />

      <View style={styles.controls}>
        <View style={styles.addBar}>
          <TextField
            containerStyle={styles.grow}
            value={title}
            onChangeText={setTitle}
            placeholder={t('group.newTaskPlaceholder')}
            returnKeyType='done'
            onSubmitEditing={addTask}
            maxLength={200}
          />
          <Pressable
            onPress={addTask}
            hitSlop={hitSlops[0.75]}
            style={styles.addBtn}
          >
            <Ionicons name='add-circle' size={38} color={theme.$colors.brand} />
          </Pressable>
        </View>

        {(tasks?.length ?? 0) > 4 && (
          <TextField
            value={search}
            onChangeText={setSearch}
            placeholder={t('group.search')}
            autoCapitalize='none'
            autoCorrect={false}
          />
        )}
      </View>

      {isLoading ? (
        <Loading />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={item => item.id}
          style={styles.listFlex}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps='handled'
          keyboardDismissMode='on-drag'
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          renderItem={({ item }) => (
            <TaskRow
              task={item}
              assigneeEmail={
                item.assignedTo ? emailById.get(item.assignedTo) : null
              }
              onComplete={() => complete(item)}
              onPress={() =>
                navigation.navigate('TaskDetail', { groupId, task: item })
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon='checkbox-outline'
              title={
                search ? t('group.noMatches') : t('group.emptyTitle')
              }
              message={search ? undefined : t('group.emptyMessage')}
            />
          }
        />
      )}
    </Screen>
  )
}

const styles = StyleSheet.create(theme => ({
  controls: {
    padding: theme.$space * 0.75,
    gap: theme.$space * 0.5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.$colors.border,
  },
  addBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  grow: {
    flex: 1,
  },
  addBtn: {
    height: 50,
    justifyContent: 'center',
  },
  listFlex: {
    flex: 1,
  },
  list: {
    padding: theme.$space * 0.5,
    flexGrow: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: theme.$space * 0.6,
    paddingHorizontal: theme.$space * 0.6,
    borderRadius: theme.$radii * 2,
  },
  rowPressed: {
    backgroundColor: theme.$colors.surface,
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  metaLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  doneText: {
    textDecorationLine: 'line-through',
  },
}))
