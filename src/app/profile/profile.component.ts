import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ProfileService } from '../services/profile.service';

@Component({
  selector: 'app-profile',
  imports: [FormsModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
})
export class ProfileComponent implements OnInit {
  private readonly profileService = inject(ProfileService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  // Signals, not plain fields: the app runs zoneless, so only signal changes redraw the view.
  readonly nickname = signal('');
  readonly displayName = signal('');
  readonly bio = signal('');
  readonly heightCm = signal<number | null>(null);
  readonly weightKg = signal<number | null>(null);

  readonly busy = signal(false);
  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly emailPreview = signal('');

  readonly initials = computed(() => {
    const src = (this.nickname() || this.displayName() || this.emailPreview() || '?').trim();
    return src.charAt(0).toUpperCase();
  });

  ngOnInit(): void {
    this.profileService.profile$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((p) => {
        if (!p) return;
        this.emailPreview.set(p.email ?? '');
        this.nickname.set(p.nickname?.trim() ?? '');
        this.displayName.set(p.displayName?.trim() ?? '');
        this.bio.set(p.bio?.trim() ?? '');
        this.heightCm.set(p.heightCm ?? null);
        this.weightKg.set(p.weightKg ?? null);
      });
  }

  async save(): Promise<void> {
    this.error.set(null);
    this.message.set(null);
    this.busy.set(true);
    try {
      await this.profileService.saveProfile({
        nickname: this.nickname(),
        displayName: this.displayName(),
        bio: this.bio(),
        heightCm: this.heightCm(),
        weightKg: this.weightKg(),
      });
      this.message.set('Profiel opgeslagen.');
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Profiel opslaan mislukt.');
    } finally {
      this.busy.set(false);
    }
  }

  async logout(): Promise<void> {
    await this.authService.logout();
    await this.router.navigateByUrl('/login');
  }
}
