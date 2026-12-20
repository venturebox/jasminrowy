import { cache } from 'react'
import { createCms } from 'v0-cms'
import config from '@/v0-cms.config'

export const cms = createCms({ config })

export const getCachedApartmentEntry = cache((slug: string) =>
  cms.getEntry('apartments', slug),
)
