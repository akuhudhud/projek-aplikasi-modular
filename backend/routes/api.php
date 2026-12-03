<?php

/*
|--------------------------------------------------------------------------
| API Route Modules
|--------------------------------------------------------------------------
|
| Each module owns one API domain.
|
*/

require __DIR__.'/api/auth.php';

require __DIR__.'/api/identity.php';

require __DIR__.'/api/runner.php';

require __DIR__.'/api/custom_delivery.php';

require __DIR__.'/api/custom_delivery_lifecycle.php';

require __DIR__.'/api/profiles.php';

require __DIR__.'/api/admin.php';
