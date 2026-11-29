import { describe, it, expect } from 'vitest'
import { errorMessage, translateValidationMessage } from './errorMessage'

const apiError = (status, message) => ({ response: { status, data: { message } } })

describe('errorMessage', () => {
  it('translates the exact brand error the server returned (description > 300 chars)', () => {
    const e = apiError(400, ['description must be shorter than or equal to 300 characters'])
    expect(errorMessage(e)).toBe('«توضیحات» نباید بیشتر از 300 کاراکتر باشد')
  })

  it('joins several validation problems (max 3, no duplicates)', () => {
    const e = apiError(400, [
      'name should not be empty',
      'name should not be empty',
      'value must not be less than 1',
      'title must be a string',
      'code must be a string',
    ])
    const out = errorMessage(e)
    expect(out).toBe('«نام» الزامی است، «مقدار» نباید کمتر از 1 باشد، «عنوان» نامعتبر است')
  })

  it('passes Persian messages from the API through unchanged', () => {
    expect(errorMessage(apiError(400, 'درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد'))).toBe(
      'درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد',
    )
  })

  it('explains an unknown field the API refused', () => {
    expect(errorMessage(apiError(400, ['property foo should not exist']))).toContain('foo')
  })

  it('has readable text for status codes without a message', () => {
    expect(errorMessage({ response: { status: 413, data: {} } })).toMatch(/حجم/)
    expect(errorMessage({ response: { status: 403, data: {} } })).toMatch(/دسترسی/)
    expect(errorMessage({ response: { status: 500, data: {} } })).toBe('خطای سرور (500)')
  })

  it('distinguishes a timeout from no connection', () => {
    expect(errorMessage({ code: 'ECONNABORTED' })).toMatch(/پاسخی/)
    expect(errorMessage({ message: 'Network Error' })).toBe('ارتباط با سرور برقرار نشد')
  })

  it('translateValidationMessage ignores non-strings', () => {
    expect(translateValidationMessage(undefined)).toBe('')
  })

  it('translates common plain-English server messages', () => {
    expect(errorMessage(apiError(413, 'File too large'))).toMatch(/حجم فایل/)
    expect(errorMessage(apiError(429, 'ThrottlerException: Too Many Requests'))).toMatch(/تعداد درخواست/)
    expect(errorMessage(apiError(401, 'Unauthorized'))).toMatch(/دوباره وارد/)
    expect(errorMessage(apiError(500, 'Internal server error'))).toMatch(/خطای داخلی/)
  })
})
