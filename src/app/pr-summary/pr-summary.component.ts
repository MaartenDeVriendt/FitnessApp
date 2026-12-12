import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs/operators';
import { WeeklyService } from '../services/weekly.service';

interface StrengthGroup {
  exerciseKey: string;
  exerciseName: string;
  topKg: number;
  sets: { setIndex: number; bestKg: number }[];
}

/**
 * Best weight logged on each set per exercise, plus longest cardio sessions, across all week logs.
 */
@Component({
  selector: 'app-pr-summary',
  imports: [],
  templateUrl: './pr-summary.component.html',
  styleUrl: './pr-summary.component.scss',
})
export class PrSummaryComponent {
  private readonly weeklyService = inject(WeeklyService);

  readonly records = toSignal(
    this.weeklyService.allWeekLogs$().pipe(map((logs) => this.weeklyService.listSetPersonalRecords(logs))),
    { initialValue: [] },
  );

  readonly cardioRecords = toSignal(
    this.weeklyService.allWeekLogs$().pipe(map((logs) => this.weeklyService.listCardioPersonalRecords(logs))),
    { initialValue: [] },
  );

  /** One card per exercise, with its heaviest set up top. */
  readonly strengthGroups = computed<StrengthGroup[]>(() => {
    const groups = new Map<string, StrengthGroup>();
    for (const r of this.records()) {
      if (r.bestKg <= 0) continue;
      let g = groups.get(r.exerciseKey);
      if (!g) {
        g = { exerciseKey: r.exerciseKey, exerciseName: r.exerciseName, topKg: 0, sets: [] };
        groups.set(r.exerciseKey, g);
      }
      g.sets.push({ setIndex: r.setIndex, bestKg: r.bestKg });
      g.topKg = Math.max(g.topKg, r.bestKg);
    }
    return [...groups.values()];
  });

  readonly cardioRows = computed(() => this.cardioRecords().filter((r) => r.bestMinutes > 0));
}
