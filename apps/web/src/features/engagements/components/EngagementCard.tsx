import { Link } from '@tanstack/react-router'
import { ArrowRight, CalendarDays } from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '#/components/ui/card'
import { ENGAGEMENTS_COPY, ROLE_LABELS } from '../constants'
import type { EngagementSummary } from '../types'

export function EngagementCard({
  engagement,
}: {
  engagement: EngagementSummary
}) {
  return (
    <Card className="gap-4 p-4">
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">
            {ROLE_LABELS[engagement.role] ?? engagement.role}
          </Badge>
          <Badge
            variant={engagement.materialitySaved ? 'success' : 'outline'}
          >
            {engagement.materialitySaved
              ? 'Materialitas tersimpan'
              : 'Materialitas belum diisi'}
          </Badge>
        </div>
        <CardTitle className="min-w-0">
          <h2 className="text-lg font-semibold break-words">
            {engagement.clientName}
          </h2>
        </CardTitle>
        <CardDescription className="flex items-center gap-2 text-sm">
          <CalendarDays className="size-4" aria-hidden="true" />
          Tahun buku {engagement.fiscalYear}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <p className="flex items-center justify-between gap-2">
          <span>Otomasi sampling</span>
          <span className="font-medium text-foreground tabular-nums">
            {engagement.samplingRunCount} kali
          </span>
        </p>
        <p className="flex items-center justify-between gap-2">
          <span>Kertas kerja vouching</span>
          <span className="font-medium text-foreground tabular-nums">
            {engagement.vouchingPaperCount} sampel
          </span>
        </p>
      </CardContent>

      <CardFooter>
        <Button asChild className="h-12 w-full">
          <Link
            to="/engagements/$engagementId/materiality"
            params={{ engagementId: engagement.id }}
          >
            {ENGAGEMENTS_COPY.open}
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  )
}
