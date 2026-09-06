import { Controller } from 'react-hook-form'

import TextField from 'components/TextField'

// react-hook-form <-> TextField glue.
const FormField = ({ control, name, rules, defaultValue = '', ...rest }) => (
  <Controller
    control={control}
    name={name}
    rules={rules}
    defaultValue={defaultValue}
    render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
      <TextField
        value={value ?? ''}
        onChangeText={onChange}
        onBlur={onBlur}
        error={error?.message}
        {...rest}
      />
    )}
  />
)

export default FormField
