import { z } from 'zod'
import { defineCollection, defineConfig, fields } from 'v0-cms/config'

export const apartmentSchema = z.object({
  name: z.string().min(1),
  detail: z.string().min(1),
  image: fields.image(),
  imageAlt: z.string().min(1),
  gallery: z.array(z.string()).default([]),
  guests: z.number().int().min(1).max(8),
  beds: z.string().min(1),
  size: z.string().min(1),
  price: z.number().int().positive(),
  rating: z.string().min(1),
  reviews: z.number().int().nonnegative(),
  label: z.string().min(1),
  features: fields.tags().default([]),
  status: z.enum(['draft', 'published']).default('published'),
})

export default defineConfig({
  collections: {
    apartments: defineCollection({
      label: 'Apartamenty',
      titleField: 'name',
      schema: apartmentSchema,
    }),
  },
})
