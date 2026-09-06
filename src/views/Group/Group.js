import { useState } from 'react'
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
import { useGroup } from 'api/groups'
import { useCreateTask, useTasks, useToggleTask } from 'api/tasks'
import { showErrorToast } from 'lib/toast'
import { t } from 'lib/i18n'

const TaskRow = ({ task, onToggle, onPress }) => {
  const { theme } = useUnistyles()

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <Pressable onPress={onToggle} hitSlop={hitSlops[1]}>
        <Ionicons
          name={task.done ? 'checkmark-circle' : 'ellipse-outline'}
          size={24}
          color={task.done ? theme.$colors.success : theme.$colors.textMuted}
        />
      </Pressable>

      <View style={styles.rowBody}>
        <Text
          numberOfLines={2}
          style={task.done && styles.doneText}
          color={task.done ? theme.$colors.textMuted : undefined}
        >
          {task.title}
        </Text>
        {!!task.assignedTo && (
          <Text variant='caption' muted numberOfLines={1}>
            {t('group.assignedTo', { email: task.assignedTo })}
          </Text>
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
  const { data: tasks, isLoading, isRefetching, refetch } = useTasks(groupId)
  const createTask = useCreateTask()
  const toggleTask = useToggleTask()

  const [title, setTitle] = useState('')

  const addTask = () => {
    const trimmed = title.trim()
    if (!trimmed) return

    createTask.mutate(
      { groupId, title: trimmed },
      {
        onSuccess: () => setTitle(''),
        onError: error => showErrorToast(error, 'group.addTaskFailed'),
      },
    )
  }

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

      <View style={styles.addBar}>
        <TextField
          containerStyle={styles.addInput}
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

      {isLoading ? (
        <Loading />
      ) : (
        <FlatList
          data={tasks ?? []}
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
              onToggle={() =>
                toggleTask.mutate({
                  groupId,
                  id: item.id,
                  done: !item.done,
                })
              }
              onPress={() =>
                navigation.navigate('TaskDetail', { groupId, task: item })
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon='checkbox-outline'
              title={t('group.emptyTitle')}
              message={t('group.emptyMessage')}
            />
          }
        />
      )}
    </Screen>
  )
}

const styles = StyleSheet.create(theme => ({
  addBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: theme.$space * 0.75,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.$colors.border,
  },
  addInput: {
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
    gap: 2,
  },
  doneText: {
    textDecorationLine: 'line-through',
  },
}))
