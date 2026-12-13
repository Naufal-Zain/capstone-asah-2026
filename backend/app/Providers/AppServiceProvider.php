<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Panggilan yang memakai LLM/model. Dashboard bisa memicu summary +
        // forecast + chat berdekatan, jadi beri ruang untuk burst wajar.
        RateLimiter::for('ai', function (Request $request) {
            return Limit::perMinute(30)->by($request->user()?->id ?: $request->ip());
        });

        // Baca/ubah tiket keluhan hanya menyentuh file JSONL, bukan LLM.
        // Jangan sampai daftar keluhan menghabiskan kuota panggilan AI.
        RateLimiter::for('ai-read', function (Request $request) {
            return Limit::perMinute(60)->by($request->user()?->id ?: $request->ip());
        });
    }
}
