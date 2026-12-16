import { locationSchema, meterCommentSchema, meterSchema, ownerLocationSchema } from './schema'

const validLocation = {
  name: 'Cabin',
  address: 'Hyttevegen 1',
  serialNumber: 'SN-1',
  zone: 'NO1',
  hasNorgesPriceAgreement: false,
  isActive: true,
}

describe('locationSchema', () => {
  it('accepts a valid location', () => {
    expect(locationSchema.safeParse(validLocation).success).toBe(true)
  })

  it.each(['name', 'address', 'serialNumber'] as const)('requires %s', (field) => {
    expect(locationSchema.safeParse({ ...validLocation, [field]: '  ' }).success).toBe(false)
  })

  it.each(['name', 'address', 'serialNumber'] as const)(
    'allows %s up to 100 characters',
    (field) => {
      expect(locationSchema.safeParse({ ...validLocation, [field]: 'x'.repeat(100) }).success).toBe(
        true,
      )
      expect(locationSchema.safeParse({ ...validLocation, [field]: 'x'.repeat(101) }).success).toBe(
        false,
      )
    },
  )

  it.each(['NO1', 'NO2', 'NO3', 'NO4', 'NO5'])('accepts zone %s', (zone) => {
    expect(locationSchema.safeParse({ ...validLocation, zone }).success).toBe(true)
  })

  it.each(['NO6', 'SE3', 'no1', ''])('rejects zone "%s"', (zone) => {
    expect(locationSchema.safeParse({ ...validLocation, zone }).success).toBe(false)
  })
})

describe('meterSchema', () => {
  const validMeter = { locationId: 'abc', deviceId: '58:CF:79:9C:93:AE' }

  it('accepts a meter without a comment', () => {
    expect(meterSchema.safeParse(validMeter).success).toBe(true)
  })

  it('requires a location and a device id', () => {
    expect(meterSchema.safeParse({ ...validMeter, locationId: '' }).success).toBe(false)
    expect(meterSchema.safeParse({ ...validMeter, deviceId: ' ' }).success).toBe(false)
  })

  it('limits device id to 100 and comment to 200 characters', () => {
    expect(meterSchema.safeParse({ ...validMeter, deviceId: 'x'.repeat(101) }).success).toBe(false)
    expect(meterSchema.safeParse({ ...validMeter, comment: 'x'.repeat(200) }).success).toBe(true)
    expect(meterSchema.safeParse({ ...validMeter, comment: 'x'.repeat(201) }).success).toBe(false)
  })
})

describe('ownerLocationSchema', () => {
  const valid = {
    name: 'Cabin',
    address: 'Hyttevegen 1',
    zone: 'NO1',
    hasNorgesPriceAgreement: false,
    isActive: true,
  }

  it('accepts a valid edit', () => {
    expect(ownerLocationSchema.safeParse(valid).success).toBe(true)
  })

  it('requires name and address', () => {
    expect(ownerLocationSchema.safeParse({ ...valid, name: '  ' }).success).toBe(false)
    expect(ownerLocationSchema.safeParse({ ...valid, address: '' }).success).toBe(false)
  })

  it('limits name and address to 100 characters', () => {
    expect(ownerLocationSchema.safeParse({ ...valid, name: 'x'.repeat(100) }).success).toBe(true)
    expect(ownerLocationSchema.safeParse({ ...valid, name: 'x'.repeat(101) }).success).toBe(false)
    expect(ownerLocationSchema.safeParse({ ...valid, address: 'x'.repeat(101) }).success).toBe(
      false,
    )
  })

  it('does not carry the serial number, which stays with an administrator', () => {
    const parsed = ownerLocationSchema.parse({ ...valid, serialNumber: 'SN-1' })

    expect(parsed).toEqual(valid)
  })

  it('requires a valid price zone (spec 025)', () => {
    expect(ownerLocationSchema.safeParse({ ...valid, zone: 'NO6' }).success).toBe(false)
  })
})

describe('meterCommentSchema', () => {
  it('allows no comment and up to 200 characters', () => {
    expect(meterCommentSchema.safeParse({}).success).toBe(true)
    expect(meterCommentSchema.safeParse({ comment: 'x'.repeat(200) }).success).toBe(true)
  })

  it('rejects 201 characters', () => {
    expect(meterCommentSchema.safeParse({ comment: 'x'.repeat(201) }).success).toBe(false)
  })
})
