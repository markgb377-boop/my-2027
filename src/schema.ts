import { z } from 'zod'
import { isValidDate } from './dates'

// The app's security policy blocks generated code, so keep zod in its plain mode.
z.config({ jitless: true })

const date = z.string().refine(isValidDate, 'must be a real date, written YYYY-MM-DD')
const id = z.string().min(1)
const pence = z.number().int().min(0)
const range = z.object({ start: date, end: date }).refine(r => r.end >= r.start, 'ends before it starts')

const task = z.object({ id, text: z.string(), done: z.boolean().default(false), essential: z.boolean().default(false) })

const listItem = z.object({
  id, text: z.string(), done: z.boolean().default(false),
  date: date.nullable().default(null), costPence: pence.nullable().default(null),
})
const list = z.object({
  id, title: z.string(),
  tickable: z.boolean().default(false), dated: z.boolean().default(false), costed: z.boolean().default(false),
  placeholder: z.string().default('Add an item'),
  /** Adding an item here also ticks this habit for the current period. */
  ticksHabitId: z.string().nullable().default(null),
  items: z.array(listItem).default([]),
})

const goal = z.object({
  id, title: z.string(), icon: z.string().default('•'), summary: z.string().default(''),
  kind: z.enum(['general', 'weight', 'course', 'debt']).default('general'),
  paused: z.boolean().default(false),
  /** A paused goal gently offers itself again from this date. */
  resumeHint: date.nullable().default(null),
  nextAction: z.string().default(''),
  alternate: z.object({ names: z.tuple([z.string(), z.string()]), anchorWeek: date }).nullable().default(null),
  budgetPence: pence.nullable().default(null),
  showBudget: z.boolean().default(false),
  lists: z.array(list).default([]),
})

const habit = z.object({
  id, goalId: z.string(), title: z.string(),
  period: z.enum(['week', 'month']).default('week'),
  target: z.number().int().min(1).max(31),
  /** Only show on these days (0 = Monday). Empty means any day. */
  days: z.array(z.number().int().min(0).max(6)).default([]),
  essential: z.boolean().default(false),
})

const debt = z.object({
  id, name: z.string(), balancePence: pence, rate: z.number().min(0).max(2000), minimumPence: pence,
  history: z.array(z.object({ date, balancePence: pence })).default([]),
  /** Months ('YYYY-MM') in which the minimum was paid. */
  paidMonths: z.array(z.string()).default([]),
})

export const dataSchema = z.object({
  createdAt: date.nullable().default(null),
  lastExport: date.nullable().default(null),
  exportSnoozedUntil: date.nullable().default(null),
  goals: z.array(goal).default([]),
  habits: z.array(habit).default([]),
  course: z.array(z.object({ id, start: date, title: z.string().default(''), note: z.string().default(''), tasks: z.array(task) })).default([]),
  phases: z.array(z.object({ id, title: z.string(), start: date, end: date, tasks: z.array(task) })).default([]),
  dates: z.array(z.object({ id, label: z.string(), start: date, end: date.nullable().default(null) })).default([]),
  lightWeeks: z.array(range).default([]),
  /** date -> ids of habits done that day */
  log: z.record(date, z.array(z.string())).default({}),
  notes: z.record(date, z.string()).default({}),
  health: z.object({
    startLb: z.number().positive().nullable().default(null),
    targetLb: z.number().positive().nullable().default(null),
    targetDate: date.nullable().default(null),
    weighIns: z.array(z.object({ date, lb: z.number().positive() })).default([]),
  }).default({ startLb: null, targetLb: null, targetDate: null, weighIns: [] }),
  debts: z.array(debt).default([]),
}).superRefine((d, ctx) => {
  const groups: [string, { id: string }[]][] = [
    ['goals', d.goals], ['habits', d.habits], ['debts', d.debts],
    ['tasks', [...d.course, ...d.phases].flatMap(w => w.tasks)], ['dates', d.dates],
    ['lists', d.goals.flatMap(g => g.lists)],
  ]
  for (const [name, items] of groups)
    if (new Set(items.map(i => i.id)).size !== items.length)
      ctx.addIssue({ code: 'custom', message: `two ${name} share the same id` })
})

export type Data = z.infer<typeof dataSchema>
export type Goal = Data['goals'][number]
export type Habit = Data['habits'][number]
export type Task = Data['course'][number]['tasks'][number]
export type GoalList = Goal['lists'][number]
export type Debt = Data['debts'][number]
