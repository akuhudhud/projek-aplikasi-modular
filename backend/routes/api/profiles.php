<?php

use App\Http\Controllers\Api\RunnerPublicProfileController;
use App\Http\Controllers\Api\RunnerPublicReviewsController;
use App\Http\Controllers\Api\RunnerTaskRatingController;
use App\Http\Middleware\AuthenticateSession;
use Illuminate\Support\Facades\Route;

// Public Runner Profile
Route::get('/runners/{slug}', [
    RunnerPublicProfileController::class,
    'show',
]);

Route::get('/runners/{slug}/reviews', [
    RunnerPublicReviewsController::class,
    'index',
]);

// Runner manages own public profile
Route::post('/me/runner-profile', [
    RunnerPublicProfileController::class,
    'save',
])->middleware(AuthenticateSession::class);

// Customer submits rating for completed Custom Delivery
Route::post(
    '/custom-deliveries/{customDeliveryId}/rating',
    [RunnerTaskRatingController::class, 'storeOrUpdate']
)->middleware(AuthenticateSession::class);

// Customer updates existing rating
Route::patch(
    '/custom-deliveries/{customDeliveryId}/rating',
    [RunnerTaskRatingController::class, 'storeOrUpdate']
)->middleware(AuthenticateSession::class);
