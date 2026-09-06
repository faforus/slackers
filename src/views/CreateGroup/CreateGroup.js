import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import AppBar from 'components/AppBar'
import Button from 'components/Button'
import Screen from 'components/Screen'
import Text from 'components/Text'
import TextField from 'components/TextField'
import { useCurrentEmail } from 'api/auth'
import { cleanEmail, isEmail } from 'api/helpers'
import { useCreateGroup } from 'api/groups'
import { showErrorToast, showToast } from 'lib/toast'
import { t } from 'lib/i18n'

export default function CreateGroup({ navigation }) {
  const { theme } = useUnistyles()
  const ownEmail = useCurrentEmail()
  const createGroup = useCreateGroup()

  const [name, setName] = useState('')
  const [emailDraft, setEmailDraft] = useState('')
  const [emails, setEmails] = useState([])
  const [emailError, setEmailError] = useState(null)

  const addEmail = () => {
    const value = cleanEmail(emailDraft)

    if (!value) return
    if (!isEmail(value)) {
      setEmailError(t('login.emailInvalid'))
      return
    }
    if (value === ownEmail) {
      setEmailError(t('createGroup.ownEmail'))
      return
    }
    if (emails.includes(value)) {
      setEmailDraft('')
      return
    }

    setEmails(prev => [...prev, value])
    setEmailDraft('')
    setEmailError(null)
  }

  const removeEmail = value =>
    setEmails(prev => prev.filter(item => item !== value))

  const submit = () => {
    const trimmed = name.trim()
    if (!trimmed) return

    createGroup.mutate(
      { name: trimmed, emails },
      {
        onSuccess: result => {
          if (result.notAdded?.length) {
            showToast(
              t('createGroup.someNotAdded', {
                emails: result.notAdded.join(', '),
              }),
            )
          }
          navigation.goBack()
        },
        onError: error => showErrorToast(error, 'createGroup.failed'),
      },
    )
  }

  return (
    <Screen edges={['top']} padded={false}>
      <AppBar
        title={t('createGroup.title')}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.body}>
        <TextField
          label={t('createGroup.nameLabel')}
          value={name}
          onChangeText={setName}
          placeholder={t('createGroup.namePlaceholder')}
          autoFocus
          maxLength={80}
          returnKeyType='done'
        />

        <View style={styles.membersSection}>
          <Text variant='label' muted>
            {t('createGroup.membersLabel')}
          </Text>

          <View style={styles.addRow}>
            <TextField
              containerStyle={styles.addInput}
              value={emailDraft}
              onChangeText={text => {
                setEmailDraft(text)
                setEmailError(null)
              }}
              error={emailError}
              placeholder='friend@example.com'
              autoCapitalize='none'
              autoCorrect={false}
              keyboardType='email-address'
              inputMode='email'
              returnKeyType='done'
              onSubmitEditing={addEmail}
            />
            <Button
              title={t('common.add')}
              variant='subtle'
              size='sm'
              fullWidth={false}
              onPress={addEmail}
              style={styles.addButton}
            />
          </View>

          <View style={styles.chips}>
            {emails.map(value => (
              <Pressable
                key={value}
                onPress={() => removeEmail(value)}
                style={styles.chip}
              >
                <Text variant='caption'>{value}</Text>
                <Ionicons
                  name='close'
                  size={14}
                  color={theme.$colors.textMuted}
                />
              </Pressable>
            ))}
          </View>

          <Text variant='caption' muted>
            {t('createGroup.hint')}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <Button
          title={t('createGroup.submit')}
          onPress={submit}
          loading={createGroup.isPending}
          disabled={!name.trim()}
        />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create(theme => ({
  body: {
    flex: 1,
    padding: theme.$space,
    gap: theme.$space,
  },
  membersSection: {
    gap: 10,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  addInput: {
    flex: 1,
  },
  addButton: {
    marginTop: 2,
    minHeight: 50,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: theme.$radii * 3,
    backgroundColor: theme.$colors.surface,
  },
  footer: {
    padding: theme.$space,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.$colors.border,
  },
}))
