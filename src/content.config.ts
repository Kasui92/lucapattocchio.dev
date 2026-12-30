import { collections as blog } from '@jaamd/site/collections'
import { file } from 'astro/loaders'
import { z } from 'astro/zod'
import { defineCollection } from 'astro:content'

const socials = defineCollection({
    loader: file('src/contents/socials.json'),
    schema: z.object({
        id: z.string(),
        label: z.string(),
        url: z.string().url(),
        icon: z.string(),
        group: z.enum(['code', 'social', 'contact']),
        order: z.number(),
    }),
})

const navigation = defineCollection({
    loader: file('src/contents/navigation.json'),
    schema: z.object({
        id: z.string(),
        label: z.string(),
        url: z.string(),
        order: z.number(),
    }),
})

const experiences = defineCollection({
    loader: file('src/contents/experiences.json', {
        parser: (data: string) => {
            const arrayData = JSON.parse(data) as any[]
            return arrayData?.map((item, index) => {
                return {
                    id: index.toString(),
                    ...item,
                }
            })
        },
    }),
    schema: z.object({
        position: z.string(),
        company: z.string(),
        companyUrl: z.string().url(),
        workExperience: z.string(),
        startDate: z.string().refine((date) => !isNaN(Date.parse(date)), {
            message: 'Invalid date format',
        }),
        endDate: z
            .string()
            .refine((date) => !isNaN(Date.parse(date)), {
                message: 'Invalid date format',
            })
            .optional(),
        location: z.string(),
    }),
})

const works = defineCollection({
    loader: file('src/contents/works.json', {
        parser: (data: string) => {
            const arrayData = JSON.parse(data) as any[]
            return arrayData?.map((item, index) => {
                return {
                    id: index.toString(),
                    ...item,
                }
            })
        },
    }),
    schema: ({ image }) =>
        z.object({
            title: z.string(),
            description: z.string(),
            image: image(),
            url: z.string().url(),
            category: z.enum(['tools', 'websites']),
        }),
})

export const collections = {
    ...blog,
    socials,
    navigation,
    experiences,
    works,
}
