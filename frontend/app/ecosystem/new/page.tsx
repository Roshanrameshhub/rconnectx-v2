'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ArrowLeft, Building2 } from 'lucide-react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/app-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import { useCreateStartup } from '@/lib/hooks/api/use-startups'
import { STARTUP_STAGES } from '@/lib/ecosystem'

export default function NewEcosystemPage() {
  useProtectedRoute()
  const router = useRouter()
  const create = useCreateStartup()
  const [form, setForm] = useState({
    name: '',
    description: '',
    industry: '',
    stage: '',
    website: '',
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await create.mutateAsync(form)
      const id = res.data.startup?.id
      toast.success('Ecosystem venture registered successfully')
      router.push(id ? `/ecosystem/${id}` : '/ecosystem')
    } catch {
      toast.error('Could not register venture')
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-lg space-y-5 pb-12">
        <Link
          href="/ecosystem"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-4" /> Ecosystem
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="rounded-2xl border border-border/60 bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8"
        >
          <div className="mb-6 flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Building2 className="size-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                Register venture
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Add your startup to the ecosystem discovery strip.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Venture name *</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                placeholder="Acme Labs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="industry">Industry</Label>
              <Input
                id="industry"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder="AI, Fintech, Climate…"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stage">Stage</Label>
              <select
                id="stage"
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value })}
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">Select stage</option>
                {STARTUP_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="website">Website</Label>
              <Input
                id="website"
                type="url"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">Description / vision</Label>
              <Textarea
                id="description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="min-h-[110px] resize-none"
                placeholder="What are you building?"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <Button type="button" variant="outline" className="flex-1" asChild>
                <Link href="/ecosystem">Cancel</Link>
              </Button>
              <Button type="submit" className="flex-1" disabled={create.isPending}>
                {create.isPending ? 'Registering…' : 'Register venture'}
              </Button>
            </div>
          </form>
        </motion.div>
      </div>
    </AppShell>
  )
}
