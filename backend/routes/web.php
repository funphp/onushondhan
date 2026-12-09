<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\InvestigationController;
use Illuminate\Support\Facades\Route;

// The public site is the Next.js frontend. Laravel's web routes serve only the
// Filament admin panel (/admin) and Sanctum's CSRF cookie endpoint.
Route::get('/', fn () => response()->json([
    'name' => config('app.name'),
    'api' => url('/api/v1'),
    'frontend' => config('onushondhan.frontend_url'),
]));

// Report-body pictures inside the admin panel, authorised by the admin's own session (drafts awaiting review included).
Route::middleware('web')->get('admin/report-images/{id}/{image}', [InvestigationController::class, 'adminImage'])->name('admin.report-image');
