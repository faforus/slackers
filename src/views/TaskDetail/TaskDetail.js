import { useState } from 'react'
import { Alert, Platform, Pressable, View } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import AppBar from 'components/AppBar'
import Button from 'components/Button'
import Screen from 'components/Screen'
import Text from 'components/Text'
import TextField from 'components/TextField'
import { useCurrentUser } from 'api/auth'
import { useMembers } from 'api/members'
import {
  useCompleteTask,
  useCreateTask,
  useDeleteTask,
  useUndermineTask,
  useUpdateTask,
} from 'api/tasks'
import {
  DEADLINE_TYPES,
  PRIORITIES,
  REMINDER_OPTIONS,
  REPEAT_RULES,
} from 'configs/tasks'
import { formatDeadline } from 'lib/formatDate'
import { showErrorToast } from 'lib/toast'
import { t } from 'lib/i18n'

const Chips = ({ options, value, onChange }) => {
  const { theme } = useUnistyles()

  return (
    <View style={styles.chips}>
      {options.map(option => {
        const active = option.value === value
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            style={[
              styles.chip,
              {
                backgroundColor: active
                  ? theme.$colors.brand
                  : theme.$colors.surface,
              },
            ]}
          >
            <Text
              variant='caption'
              color={active ? theme.$colors.white : theme.$colors.text}
            >
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const Field = ({ label, children }) => (
  <View style={styles.field}>
    <Text variant='label' muted>
      {label}
    </Text>
    {children}
  </View>
)

export default function TaskDetail({ navigation, route }) {
  const { groupId, task } = route.params
  const isEdit = !!task
  const { theme } = useUnistyles()

  const userId = useCurrentUser()?.id
  const { data: members = [] } = useMembers(groupId)
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const completeTask = useCompleteTask()
  const undermineTask = useUndermineTask()
  const deleteTask = useDeleteTask()

  const [name, setName] = useState(task?.name ?? '')
  const [priority, setPriority] = useState(task?.priority ?? 2)
  const [assignedTo, setAssignedTo] = useState(task?.assignedTo ?? null)
  const [deadlineType, setDeadlineType] = useState(task?.deadlineType ?? 'none')
  const [deadlineDate, setDeadlineDate] = useState(
    task?.currentDeadline ? new Date(task.currentDeadline) : null,
  )
  const [repeatRule, setRepeatRule] = useState(task?.repeatRule ?? 'daily')
  const [reminder, setReminder] = useState(task?.reminderLeadMinutes ?? null)
  const [pickerMode, setPickerMode] = useState(null)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')

  // Stable "one hour from now" default for the picker when nothing is set yet.
  const [pickerFallback] = useState(() => new Date(Date.now() + 3600_000))

  const hasDeadline = deadlineType !== 'none'
  const isCreator = isEdit && task.createdBy === userId
  const canComplete = isEdit && task.status !== 'completed'
  const busy =
    createTask.isPending ||
    updateTask.isPending ||
    completeTask.isPending ||
    undermineTask.isPending ||
    deleteTask.isPending

  const onPickerChange = (event, selected) => {
    if (event.type === 'dismissed' || !selected) {
      setPickerMode(null)
      return
    }
    const base = deadlineDate ?? new Date()
    const next = new Date(selected)
    if (pickerMode === 'date') {
      next.setHours(base.getHours(), base.getMinutes(), 0, 0)
      setDeadlineDate(next)
      if (Platform.OS === 'android') {
        setPickerMode('time')
        return
      }
    } else {
      next.setFullYear(base.getFullYear(), base.getMonth(), base.getDate())
      setDeadlineDate(next)
    }
    setPickerMode(null)
  }

  const buildPayload = () => ({
    name: name.trim(),
    priority,
    assignedTo,
    deadlineType,
    currentDeadline: hasDeadline ? (deadlineDate?.toISOString() ?? null) : null,
    repeatRule: deadlineType === 'repeating' ? repeatRule : null,
    reminderLeadMinutes: hasDeadline ? reminder : null,
  })

  const save = () => {
    if (!name.trim()) return
    if (hasDeadline && !deadlineDate) {
      showErrorToast(null, 'task.deadlineRequired')
      return
    }

    const payload = buildPayload()
    const opts = {
      onSuccess: () => navigation.goBack(),
      onError: error => showErrorToast(error, 'task.saveFailed'),
    }

    if (isEdit) {
      updateTask.mutate({ groupId, id: task.id, ...payload }, opts)
    } else {
      createTask.mutate({ groupId, ...payload }, opts)
    }
  }

  const markDone = () =>
    completeTask.mutate(
      { groupId, id: task.id },
      {
        onSuccess: () => navigation.goBack(),
        onError: error => showErrorToast(error, 'group.completeFailed'),
      },
    )

  const sendBack = () =>
    undermineTask.mutate(
      { groupId, id: task.id, reason },
      {
        onSuccess: () => navigation.goBack(),
        onError: error => showErrorToast(error, 'task.sendBackFailed'),
      },
    )

  const confirmDelete = () =>
    Alert.alert(t('task.deleteTitle'), task.name, [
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
            label={t('task.nameLabel')}
            value={name}
            onChangeText={setName}
            placeholder={t('task.namePlaceholder')}
            autoFocus={!isEdit}
            maxLength={200}
          />

          <Field label={t('task.priorityLabel')}>
            <Chips
              options={PRIORITIES.map(p => ({
                value: p.value,
                label: t(`task.priority.${p.key}`),
              }))}
              value={priority}
              onChange={setPriority}
            />
          </Field>

          <Field label={t('task.assigneeLabel')}>
            <Chips
              options={[
                { value: null, label: t('task.unassigned') },
                ...members.map(m => ({ value: m.userId, label: m.email })),
              ]}
              value={assignedTo}
              onChange={setAssignedTo}
            />
          </Field>

          <Field label={t('task.deadlineLabel')}>
            <Chips
              options={DEADLINE_TYPES.map(value => ({
                value,
                label: t(`task.deadline.${value}`),
              }))}
              value={deadlineType}
              onChange={setDeadlineType}
            />
          </Field>

          {hasDeadline && (
            <>
              <Pressable
                onPress={() => setPickerMode('date')}
                style={styles.dateButton}
              >
                <Text color={deadlineDate ? theme.$colors.text : theme.$colors.textMuted}>
                  {deadlineDate
                    ? formatDeadline(deadlineDate.toISOString())
                    : t('task.pickDate')}
                </Text>
              </Pressable>

              {deadlineType === 'repeating' && (
                <Field label={t('task.repeatLabel')}>
                  <Chips
                    options={REPEAT_RULES.map(r => ({
                      value: r.value,
                      label: t(`task.repeat.${r.key}`),
                    }))}
                    value={repeatRule}
                    onChange={setRepeatRule}
                  />
                </Field>
              )}

              <Field label={t('task.reminderLabel')}>
                <Chips
                  options={REMINDER_OPTIONS.map(r => ({
                    value: r.value,
                    label: t(`task.remind.${r.key}`),
                  }))}
                  value={reminder}
                  onChange={setReminder}
                />
              </Field>
            </>
          )}

          {isEdit && task.status === 'undermined' && !!task.underminedReason && (
            <Text variant='caption' color={theme.$colors.danger}>
              {t('task.wasSentBack', { reason: task.underminedReason })}
            </Text>
          )}
        </View>
      </Screen>

      <View style={styles.footer}>
        {canComplete && (
          <Button
            title={
              task.status === 'undermined' ? t('task.resubmit') : t('task.markDone')
            }
            icon='checkmark'
            variant='primary'
            onPress={markDone}
            loading={completeTask.isPending}
          />
        )}

        {isEdit && task.status === 'completed' && isCreator && !rejecting && (
          <Button
            title={t('task.sendBack')}
            variant='subtle'
            onPress={() => setRejecting(true)}
          />
        )}

        {rejecting && (
          <>
            <TextField
              value={reason}
              onChangeText={setReason}
              placeholder={t('task.sendBackReason')}
              autoFocus
              multiline
            />
            <Button
              title={t('task.sendBackConfirm')}
              variant='danger'
              onPress={sendBack}
              loading={undermineTask.isPending}
            />
          </>
        )}

        <Button
          title={isEdit ? t('common.save') : t('task.create')}
          variant={canComplete || rejecting ? 'subtle' : 'primary'}
          onPress={save}
          loading={createTask.isPending || updateTask.isPending}
          disabled={!name.trim() || busy}
        />

        {isEdit && (
          <Button
            title={t('task.delete')}
            variant='ghost'
            onPress={confirmDelete}
          />
        )}
      </View>

      {pickerMode && (
        <DateTimePicker
          value={deadlineDate ?? pickerFallback}
          mode={Platform.OS === 'ios' ? 'datetime' : pickerMode}
          onChange={onPickerChange}
        />
      )}
    </Screen>
  )
}

const styles = StyleSheet.create(theme => ({
  form: {
    gap: theme.$space,
  },
  field: {
    gap: 8,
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
  dateButton: {
    minHeight: 50,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: theme.$radii * 2,
    borderWidth: 1,
    borderColor: theme.$colors.border,
  },
  footer: {
    padding: theme.$space,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.$colors.border,
  },
}))
