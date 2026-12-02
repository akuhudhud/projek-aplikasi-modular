<?php

use App\Http\Controllers\Api\CustomDeliveryLifecycleController;
use App\Http\Middleware\AuthenticateSession;
use Illuminate\Support\Facades\Route;

Route::middleware(AuthenticateSession::class)
    ->prefix('custom-deliveries/{customDeliveryId}')
    ->group(function () {
        Route::post('/start', [
            CustomDeliveryLifecycleController::class,
            'start',
        ]);

        Route::post('/arrive-pickup', [
            CustomDeliveryLifecycleController::class,
            'arrivePickup',
        ]);

        Route::post('/confirm-pickup', [
            CustomDeliveryLifecycleController::class,
            'confirmPickup',
        ]);

        Route::post('/arrive-drop', [
            CustomDeliveryLifecycleController::class,
            'arriveDrop',
        ]);

        Route::post('/complete', [
            CustomDeliveryLifecycleController::class,
            'complete',
        ]);

        Route::get('/completion-proof', [
            CustomDeliveryLifecycleController::class,
            'showCompletionProof',
        ]);
    });
