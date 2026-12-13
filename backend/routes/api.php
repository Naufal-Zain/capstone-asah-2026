<?php

use App\Http\Controllers\Api\AiController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\StoreSettingController;
use App\Http\Controllers\Api\TransactionController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

// Public Authentication
Route::post('/login', [AuthController::class, 'login']);
Route::get('/store/public', [StoreSettingController::class, 'index']);

// Protected Routes (Cashier & Admin)
Route::middleware('auth:api')->group(function () {
    // Auth Session
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/refresh', [AuthController::class, 'refresh']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // POS & Product Browsing
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/products', [ProductController::class, 'index']);
    Route::get('/products/{id}', [ProductController::class, 'show']);
    Route::patch('/products/{id}/toggle-availability', [ProductController::class, 'toggleAvailability']);

    // Transactions
    Route::get('/transactions', [TransactionController::class, 'index']);
    Route::get('/transactions/{id}', [TransactionController::class, 'show']);
    Route::post('/transactions', [TransactionController::class, 'store']);
    Route::post('/transactions/{id}/cancel', [TransactionController::class, 'cancel']);

    // Dashboard & Reports
    Route::get('/dashboard/stats', [DashboardController::class, 'stats']);
    Route::get('/reports/sales', [ReportController::class, 'sales']);
    Route::get('/reports/export-excel', [ReportController::class, 'exportExcel']);

    // AI Assistant (chat tersedia untuk admin & kasir; data penjualan hanya admin)
    Route::prefix('ai')->group(function () {
        // Panggilan LLM/model: kuota lebih ketat.
        Route::post('/chat', [AiController::class, 'chat'])->middleware('throttle:ai');

        Route::middleware('role:admin')->group(function () {
            Route::post('/summary', [AiController::class, 'summary'])->middleware('throttle:ai');
            Route::post('/forecast', [AiController::class, 'forecast'])->middleware('throttle:ai');
        });

        // Tiket keluhan tidak memanggil LLM; kuota baca/tulis terpisah agar
        // membuka tab Keluhan tidak ikut menghabiskan kuota chat.
        Route::middleware(['role:admin', 'throttle:ai-read'])->group(function () {
            Route::get('/keluhan', [AiController::class, 'keluhan']);
            Route::patch('/keluhan/{tiket}', [AiController::class, 'selesaikanKeluhan']);
        });
    });

    // Store Info
    Route::get('/settings', [StoreSettingController::class, 'index']);

    // Admin-Only Management
    Route::middleware('role:admin')->group(function () {
        // Category Management
        Route::post('/categories', [CategoryController::class, 'store']);
        Route::put('/categories/{id}', [CategoryController::class, 'update']);
        Route::delete('/categories/{id}', [CategoryController::class, 'destroy']);

        // Product Management
        Route::post('/products', [ProductController::class, 'store']);
        Route::post('/products/{id}', [ProductController::class, 'update']); // Allows file upload with POST
        Route::put('/products/{id}', [ProductController::class, 'update']);
        Route::delete('/products/{id}', [ProductController::class, 'destroy']);

        // Store Settings
        Route::post('/settings', [StoreSettingController::class, 'update']);
        Route::put('/settings', [StoreSettingController::class, 'update']);

        // User & Password Reset Management
        Route::get('/users', [UserController::class, 'index']);
        Route::post('/users/{id}/reset-password', [UserController::class, 'resetPassword']);
    });
});
