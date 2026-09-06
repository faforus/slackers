import { useState } from 'react'
import { View } from 'react-native'
import { useForm } from 'react-hook-form'
import { StyleSheet } from 'react-native-unistyles'

import Button from 'components/Button'
import FormField from 'components/FormField'
import Screen from 'components/Screen'
import Text from 'components/Text'
import useAuthStore from 'api/auth'
import { isEmail } from 'api/helpers'
import { showErrorToast } from 'lib/toast'
import { t } from 'lib/i18n'

export default function Login() {
  const signIn = useAuthStore(state => state.signIn)
  const [submitting, setSubmitting] = useState(false)

  const { control, handleSubmit } = useForm({
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async ({ email, password }) => {
    setSubmitting(true)
    try {
      await signIn({ email, password })
    } catch (error) {
      showErrorToast(error, 'login.failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text variant='title'>{t('app.name')}</Text>
        <Text muted>{t('login.tagline')}</Text>
      </View>

      <View style={styles.form}>
        <FormField
          control={control}
          name='email'
          label={t('login.email')}
          rules={{
            required: t('login.emailRequired'),
            validate: value => isEmail(value) || t('login.emailInvalid'),
          }}
          autoCapitalize='none'
          autoCorrect={false}
          autoComplete='email'
          keyboardType='email-address'
          inputMode='email'
          placeholder='you@example.com'
          returnKeyType='next'
        />

        <FormField
          control={control}
          name='password'
          label={t('login.password')}
          rules={{ required: t('login.passwordRequired') }}
          secureTextEntry
          autoCapitalize='none'
          autoComplete='current-password'
          placeholder='••••••••'
          returnKeyType='go'
          onSubmitEditing={handleSubmit(onSubmit)}
        />

        <Button
          title={t('login.submit')}
          onPress={handleSubmit(onSubmit)}
          loading={submitting}
          style={styles.submit}
        />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create(theme => ({
  content: {
    justifyContent: 'center',
    gap: theme.$space * 1.5,
  },
  header: {
    alignItems: 'center',
    gap: 6,
  },
  form: {
    gap: theme.$space * 0.75,
  },
  submit: {
    marginTop: theme.$space * 0.5,
  },
}))
