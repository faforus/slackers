import { useState } from 'react'
import { Alert, FlatList, Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import AppBar from 'components/AppBar'
import Button from 'components/Button'
import Loading from 'components/Loading'
import Screen from 'components/Screen'
import Text from 'components/Text'
import TextField from 'components/TextField'
import { useCurrentEmail, useCurrentUser } from 'api/auth'
import { cleanEmail, isEmail } from 'api/helpers'
import { useDeleteGroup, useGroup, useRenameGroup } from 'api/groups'
import { useAddMember, useMembers, useRemoveMember } from 'api/members'
import { hitSlops } from 'configs/theme'
import { showErrorToast } from 'lib/toast'
import { t } from 'lib/i18n'

export default function GroupMembers({ navigation, route }) {
  const { groupId, name } = route.params
  const { theme } = useUnistyles()

  const ownEmail = useCurrentEmail()
  const userId = useCurrentUser()?.id

  const { data: group } = useGroup(groupId)
  const { data: members, isLoading } = useMembers(groupId)
  const addMember = useAddMember()
  const removeMember = useRemoveMember()
  const renameGroup = useRenameGroup()
  const deleteGroup = useDeleteGroup()

  const isOwner = !!group && group.createdBy === userId

  const [emailDraft, setEmailDraft] = useState('')
  const [emailError, setEmailError] = useState(null)
  // null until the owner edits the field; otherwise mirror the loaded name.
  const [nameDraft, setNameDraft] = useState(null)
  const currentName = group?.name ?? name
  const groupName = nameDraft ?? currentName

  const submitEmail = () => {
    const value = cleanEmail(emailDraft)
    if (!value) return
    if (!isEmail(value)) {
      setEmailError(t('login.emailInvalid'))
      return
    }

    addMember.mutate(
      { groupId, email: value },
      {
        onSuccess: () => {
          setEmailDraft('')
          setEmailError(null)
        },
        onError: error => showErrorToast(error, 'members.addFailed'),
      },
    )
  }

  const confirmRemove = member =>
    Alert.alert(t('members.removeTitle'), member.email, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.remove'),
        style: 'destructive',
        onPress: () =>
          removeMember.mutate(
            { groupId, id: member.id },
            { onError: error => showErrorToast(error, 'members.removeFailed') },
          ),
      },
    ])

  const saveName = () => {
    const trimmed = groupName.trim()
    if (!trimmed || trimmed === currentName) return

    renameGroup.mutate(
      { id: groupId, name: trimmed },
      {
        onSuccess: () => setNameDraft(null),
        onError: error => showErrorToast(error, 'members.renameFailed'),
      },
    )
  }

  const confirmDeleteGroup = () =>
    Alert.alert(t('members.deleteGroupTitle'), group?.name ?? name, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () =>
          deleteGroup.mutate(
            { id: groupId },
            {
              onSuccess: () => navigation.popToTop(),
              onError: error =>
                showErrorToast(error, 'members.deleteGroupFailed'),
            },
          ),
      },
    ])

  const renderMember = ({ item }) => {
    const isSelf = item.email === ownEmail

    return (
      <View style={styles.memberRow}>
        <View style={styles.avatar}>
          <Text weight='700' color={theme.$colors.white}>
            {item.email.slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.memberEmail} numberOfLines={1}>
          {item.email}
          {isSelf ? ` · ${t('members.you')}` : ''}
        </Text>
        {!isSelf && (
          <Pressable onPress={() => confirmRemove(item)} hitSlop={hitSlops[1]}>
            <Ionicons
              name='trash-outline'
              size={20}
              color={theme.$colors.danger}
            />
          </Pressable>
        )}
      </View>
    )
  }

  return (
    <Screen edges={['top']} padded={false}>
      <AppBar
        title={t('members.title')}
        subtitle={group?.name ?? name}
        onBack={() => navigation.goBack()}
      />

      {isLoading ? (
        <Loading />
      ) : (
        <FlatList
          data={members ?? []}
          keyExtractor={item => item.id}
          renderItem={renderMember}
          style={styles.listFlex}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps='handled'
          ListHeaderComponent={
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
                onSubmitEditing={submitEmail}
              />
              <Button
                title={t('common.add')}
                variant='subtle'
                size='sm'
                fullWidth={false}
                onPress={submitEmail}
                loading={addMember.isPending}
                style={styles.addButton}
              />
            </View>
          }
          ListFooterComponent={
            isOwner ? (
              <View style={styles.ownerSection}>
                <Text variant='label' muted>
                  {t('members.ownerTools')}
                </Text>
                <View style={styles.addRow}>
                  <TextField
                    containerStyle={styles.addInput}
                    value={groupName}
                    onChangeText={setNameDraft}
                    maxLength={80}
                    returnKeyType='done'
                    onSubmitEditing={saveName}
                  />
                  <Button
                    title={t('common.save')}
                    variant='subtle'
                    size='sm'
                    fullWidth={false}
                    onPress={saveName}
                    loading={renameGroup.isPending}
                    disabled={
                      !groupName.trim() || groupName.trim() === currentName
                    }
                    style={styles.addButton}
                  />
                </View>
                <Button
                  title={t('members.deleteGroup')}
                  variant='danger'
                  onPress={confirmDeleteGroup}
                  loading={deleteGroup.isPending}
                  style={styles.deleteGroupBtn}
                />
              </View>
            ) : null
          }
        />
      )}
    </Screen>
  )
}

const styles = StyleSheet.create(theme => ({
  listFlex: {
    flex: 1,
  },
  list: {
    padding: theme.$space,
    gap: theme.$space * 0.5,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: theme.$space * 0.5,
  },
  addInput: {
    flex: 1,
  },
  addButton: {
    marginTop: 2,
    minHeight: 50,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: theme.$space * 0.5,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.$colors.brand,
  },
  memberEmail: {
    flex: 1,
  },
  ownerSection: {
    marginTop: theme.$space * 1.5,
    paddingTop: theme.$space,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.$colors.border,
    gap: theme.$space * 0.5,
  },
  deleteGroupBtn: {
    marginTop: theme.$space * 0.5,
  },
}))
