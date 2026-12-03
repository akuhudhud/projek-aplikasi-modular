<?php

use App\Http\Controllers\Api\AdminCustomDeliveryController;
use App\Http\Controllers\Api\CustomDeliveryController;
use App\Http\Middleware\AuthenticateSession;
use Illuminate\Support\Facades\Route;

Route::middleware(AuthenticateSession::class)
    ->prefix('custom-deliveries')
    ->group(function () {
        // Customer and Runner listing
        Route::get('/', [CustomDeliveryController::class, 'index']);

        // Customer creates a Custom Delivery
        Route::post('/', [CustomDeliveryController::class, 'store']);

        // View Custom Delivery details
        Route::get('/{customDeliveryId}', [
            CustomDeliveryController::class,
            'show',
        ]);

        // Runner submits quotation
        Route::post('/{customDeliveryId}/quotations', [
            CustomDeliveryController::class,
            'submitQuotation',
        ]);

        // Runner withdraws quotation
        Route::delete(
            '/{customDeliveryId}/quotations/{quotationId}',
            [CustomDeliveryController::class, 'withdrawQuotation']
        );

        // Customer previews quotation breakdown
        Route::get(
            '/{customDeliveryId}/quotations/{quotationId}/preview',
            [CustomDeliveryController::class, 'previewQuotation']
        );

        // Customer awards quotation
        Route::post(
            '/{customDeliveryId}/quotations/{quotationId}/award',
            [CustomDeliveryController::class, 'awardQuotation']
        );
    });

/*
|--------------------------------------------------------------------------
| Admin Custom Delivery Monitoring
|--------------------------------------------------------------------------
*/

Route::middleware([
    AuthenticateSession::class,
    'admin.permission:custom_deliveries.view',
])->prefix('admin/custom-deliveries')->group(function () {
    Route::get('/', [
        AdminCustomDeliveryController::class,
        'index',
    ]);

    Route::get('/{customDeliveryId}', [
        AdminCustomDeliveryController::class,
        'show',
    ]);
});
