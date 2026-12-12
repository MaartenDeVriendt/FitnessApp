import { afterNextRender, Component, DestroyRef, inject, Injector, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { WeeklyService } from '../services/weekly.service';
import {
  EMPTY_WEEKLY_PROGRAM,
  type ExerciseKind,
  type ProgramExercise,
  type WeeklyProgram,
} from '../models/weekly.models';
import { DAYS, dayLabel, dayOfWeekFromDate, shortDayLabel, type DayOfWeek } from '../weekly/weekly-utils';

@Component({
  selector: 'app-program-editor',
  imports: [FormsModule],
  templateUrl: './program-editor.component.html',
  styleUrl: './program-editor.component.scss',
})
export class ProgramEditorComponent implements OnInit {
  private readonly weeklyService = inject(WeeklyService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  draft = signal<WeeklyProgram>(structuredClone(EMPTY_WEEKLY_PROGRAM));
  busy = signal(false);
  message = signal<string | null>(null);
  messageIsError = signal(false);
  /** Which weekday is shown in the editor (dropdown + prev/next). */
  selectedDay = signal<DayOfWeek>(dayOfWeekFromDate(new Date()));

  readonly days = DAYS;
  dayLabel = dayLabel;
  shortDayLabel = shortDayLabel;

  readonly kinds: { id: ExerciseKind; label: string }[] = [
    { id: 'strength', label: 'Kracht' },
    { id: 'cardio', label: 'Cardio' },
  ];

  ngOnInit(): void {
    this.weeklyService
      .program$()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((p) => this.draft.set(structuredClone(p)));
  }

  onSelectDay(day: DayOfWeek): void {
    this.selectedDay.set(day);
  }

  prevEditorDay(): void {
    const i = DAYS.indexOf(this.selectedDay());
    this.selectedDay.set(DAYS[(i - 1 + DAYS.length) % DAYS.length]!);
  }

  nextEditorDay(): void {
    const i = DAYS.indexOf(this.selectedDay());
    this.selectedDay.set(DAYS[(i + 1) % DAYS.length]!);
  }

  exerciseCountLabel(day: DayOfWeek): string {
    const n = this.draft()[day].length;
    return n === 1 ? '1 oefening' : `${n} oefeningen`;
  }

  addExercise(day: DayOfWeek): void {
    const exerciseKey = crypto.randomUUID();
    const row: ProgramExercise = {
      exerciseKey,
      name: '',
      notes: '',
      kind: 'strength',
      setCount: 3,
    };
    this.draft.update((d) => ({
      ...d,
      [day]: [...d[day], row],
    }));
    afterNextRender(
      () => {
        const el = document.getElementById(`program-ex-${exerciseKey}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const nameInput = el?.querySelector<HTMLInputElement>('.ex-row input');
        nameInput?.focus();
      },
      { injector: this.injector },
    );
  }

  removeExercise(day: DayOfWeek, exerciseKey: string): void {
    this.draft.update((d) => ({
      ...d,
      [day]: d[day].filter((e) => e.exerciseKey !== exerciseKey),
    }));
  }

  updateName(day: DayOfWeek, exerciseKey: string, name: string): void {
    this.draft.update((d) => ({
      ...d,
      [day]: d[day].map((e) => (e.exerciseKey === exerciseKey ? { ...e, name } : e)),
    }));
  }

  updateNotes(day: DayOfWeek, exerciseKey: string, notes: string): void {
    this.draft.update((d) => ({
      ...d,
      [day]: d[day].map((e) => (e.exerciseKey === exerciseKey ? { ...e, notes } : e)),
    }));
  }

  updateKind(day: DayOfWeek, exerciseKey: string, kind: ExerciseKind): void {
    this.draft.update((d) => ({
      ...d,
      [day]: d[day].map((e) => {
        if (e.exerciseKey !== exerciseKey) return e;
        if (kind === 'cardio') {
          const { setCount: _, ...rest } = e;
          return { ...rest, kind: 'cardio' };
        }
        return { ...e, kind: 'strength', setCount: e.setCount ?? 3 };
      }),
    }));
  }

  updateSetCount(day: DayOfWeek, exerciseKey: string, count: number): void {
    const n = Math.min(12, Math.max(1, Math.round(Number(count)) || 3));
    this.draft.update((d) => ({
      ...d,
      [day]: d[day].map((e) => (e.exerciseKey === exerciseKey ? { ...e, setCount: n } : e)),
    }));
  }

  async save(): Promise<void> {
    this.message.set(null);
    this.messageIsError.set(false);
    this.busy.set(true);
    try {
      await this.weeklyService.saveProgram(this.draft());
      this.message.set('Opgeslagen. Je weekschema herhaalt zich elke week.');
    } catch (e: unknown) {
      this.messageIsError.set(true);
      this.message.set(e instanceof Error ? e.message : 'Opslaan mislukt.');
    } finally {
      this.busy.set(false);
    }
  }
}
