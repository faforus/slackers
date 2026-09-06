import { useState } from 'react'
import { Alert, Pressable, Switch, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import AppBar from 'components/AppBar'
import Button from 'components/Button'
import Screen from 'components/Screen'
import Text from 'components/Text'
import TextField from 'components/TextField'
import { useMembers } from 'api/members'
import {
  useCreateTask,
  useDeleteTask,
  useUpdateTask,
} from 'api/tasks'
import { showErrorToast } from 'lib/toast'
import { t } from 'lib/i18n'

export default function TaskDetail({ navigation, route }) {
  const { groupId, task } = route.params
  const isEdit = !!task
  const { theme } = useUnistyles()

  const { data: members = [] } = useMembers(groupId)
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const deleteTask = useDeleteTask()

  const [title, setTitle] = useState(task?.title ?? '')
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [assignedTo, setAssignedTo] = useState(task?.assignedTo ?? null)
  const [done, setDone] = useState(task?.done ?? false)

  const busy =
    createTask.isPending || updateTask.isPending || deleteTask.isPending

  const save = () => {
    const trimmed = title.trim()
    if (!trimmed) return

    const onError = error => showErrorToast(error, 'task.saveFailed')
    const onSuccess = () => navigation.goBack()

    if (isEdit) {
      updateTask.mutate(
        { groupId, id: task.id, title: trimmed, notes, assignedTo, done },
        { onSuccess, onError },
      )
    } else {
      createTask.mutate(
        { groupId, title: trimmed, notes, assignedTo },
        { onSuccess, onError },
      )
    }
  }

  const confirmDelete = () =>
    Alert.alert(t('task.deleteTitle'), task.title, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () =>
          deleteTask.mutate(
            { groupId, id: task.id },
            {
              onSuccess: () => navigation.goBack(),
              onError: error => showErrorToast(error, 'task.deleteFailed'),
            },
          ),
      },
    ])

  return (
    <Screen edges={['top']} padded={false}>
      <AppBar
        title={isEdit ? t('task.editTitle') : t('task.newTitle')}
        onBack={() => navigation.goBack()}
      />

      <Screen scroll edges={[]}>
        <View style={styles.form}>
          <TextField
            label={t('task.titleLabel')}
            value={title}
            onChangeText={setTitle}
            placeholder={t('task.titlePlaceholder')}
            autoFocus={!isEdit}
            maxLength={200}
          />

          <TextField
            label={t('task.notesLabel')}
            value={notes}
            onChangeText={setNotes}
            placeholder={t('task.notesPlaceholder')}
            multiline
            style={styles.notes}
          />

          <View style={styles.field}>
            <Text variant='label' muted>
              {t('task.assigneeLabel')}
            </Text>
            <View style={styles.chips}>
              <AssigneeChip
                label={t('task.unassigned')}
                active={!assignedTo}
                onPress={() => setAssignedTo(null)}
              />
              {members.map(member => (
                <AssigneeChip
                  key={member.id}
                  label={member.email}
                  active={assignedTo === member.email}
                  onPress={() => setAssignedTo(member.email)}
                />
              ))}
            </View>
          </View>

          {isEdit && (
            <View style={styles.doneRow}>
              <Text weight='600'>{t('task.doneLabel')}</Text>
              <Switch
                value={done}
                onValueChange={setDone}
                trackColor={{ true: theme.$colors.brand }}
              />
            </View>
          )}
        </View>
      </Screen>

      <View style={styles.footer}>
        <Button
          title={isEdit ? t('common.save') : t('task.create')}
          onPress={save}
          loading={busy}
          disabled={!title.trim()}
        />
        {isEdit && (
          <Button
            title={t('task.delete')}
            variant='ghost'
            onPress={confirmDelete}
            style={styles.deleteBtn}
          />
        )}
      </View>
    </Screen>
  )
}

const AssigneeChip = ({ label, active, onPress }) => {
  const { theme } = useUnistyles()

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.$colors.brand : theme.$colors.surface,
        },
      ]}
    >
      <Text
        variant='caption'
        color={active ? theme.$colors.white : theme.$colors.text}
      >
        {label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create(theme => ({
  form: {
    gap: theme.$space,
  },
  field: {
    gap: 8,
  },
  notes: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: theme.$radii * 3,
  },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  footer: {
    padding: theme.$space,
    gap: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.$colors.border,
  },
  deleteBtn: {
    marginTop: 2,
  },
}))
