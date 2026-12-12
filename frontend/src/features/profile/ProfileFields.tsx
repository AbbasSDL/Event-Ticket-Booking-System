import { InputField, TextAreaField } from '../../components/ui/Fields'
import { PROFILE_LENGTHS, type ProfileDraft, type ProfileErrors } from './profileForm'

interface ProfileFieldsProps {
  prefix: string
  values: ProfileDraft
  errors: ProfileErrors
  phoneRequired: boolean
  onChange: (field: keyof ProfileDraft, value: string) => void
  className?: string
}

export default function ProfileFields({
  prefix,
  values,
  errors,
  phoneRequired,
  onChange,
  className,
}: ProfileFieldsProps) {
  return (
    <>
      <InputField
        autoComplete="name"
        className={className}
        error={errors.fullName}
        id={`${prefix}-full-name`}
        label="Full name"
        maxLength={PROFILE_LENGTHS.fullName}
        onChange={(event) => onChange('fullName', event.target.value)}
        required
        value={values.fullName}
      />
      <InputField
        autoComplete="tel"
        className={className}
        error={errors.phone}
        id={`${prefix}-phone`}
        label="Phone number"
        maxLength={PROFILE_LENGTHS.phone}
        onChange={(event) => onChange('phone', event.target.value)}
        optional={!phoneRequired}
        required={phoneRequired}
        type="tel"
        value={values.phone}
      />
      <InputField
        className={className}
        id={`${prefix}-gender`}
        label="Gender"
        maxLength={PROFILE_LENGTHS.gender}
        onChange={(event) => onChange('gender', event.target.value)}
        optional
        value={values.gender}
      />
      <TextAreaField
        autoComplete="street-address"
        className={className}
        id={`${prefix}-address`}
        label="Address"
        maxLength={PROFILE_LENGTHS.address}
        onChange={(event) => onChange('address', event.target.value)}
        optional
        value={values.address}
      />
    </>
  )
}
