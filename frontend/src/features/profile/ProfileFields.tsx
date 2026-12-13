import type { ClipboardEvent } from 'react'
import { InputField, SelectField, TextAreaField } from '../../components/ui/Fields'
import {
  INDIA_COUNTRY_CODE,
  INDIAN_MOBILE_MESSAGE,
  PROFILE_LENGTHS,
  toPhoneDraft,
  type ProfileDraft,
  type ProfileErrors,
} from './profileForm'

const GENDER_OPTIONS = ['Male', 'Female', 'Other']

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
  function changePhone(value: string) {
    const phone = toPhoneDraft(value)
    if (phone !== null) onChange('phone', phone)
  }

  function pastePhone(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault()
    const pasted = toPhoneDraft(event.clipboardData.getData('text/plain'))
    if (!pasted) return

    const { value, selectionStart, selectionEnd } = event.currentTarget
    const start = selectionStart ?? value.length
    const end = selectionEnd ?? start
    changePhone(value.slice(0, start) + pasted + value.slice(end))
  }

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
      <div>
        <InputField
          aria-describedby={`${prefix}-phone-hint`}
          autoComplete="tel-national"
          className={className}
          error={errors.phone}
          id={`${prefix}-phone`}
          inputMode="numeric"
          label="Phone number"
          leadingText={INDIA_COUNTRY_CODE}
          maxLength={PROFILE_LENGTHS.phone}
          onChange={(event) => changePhone(event.target.value)}
          onPaste={pastePhone}
          optional={!phoneRequired}
          required={phoneRequired}
          type="tel"
          value={values.phone}
        />
        {!errors.phone && (
          <p className="mt-1.5 text-xs text-ink-muted" id={`${prefix}-phone-hint`}>
            {INDIAN_MOBILE_MESSAGE}
          </p>
        )}
      </div>
      <SelectField
        className={className}
        id={`${prefix}-gender`}
        label="Gender"
        onChange={(event) => onChange('gender', event.target.value)}
        optional
        value={values.gender}
      >
        <option value="">Select gender</option>
        {values.gender && !GENDER_OPTIONS.includes(values.gender) && (
          <option disabled value={values.gender}>
            {values.gender}
          </option>
        )}
        {GENDER_OPTIONS.map((gender) => (
          <option key={gender} value={gender}>
            {gender}
          </option>
        ))}
      </SelectField>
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
