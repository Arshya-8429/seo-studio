<?php
$profile = getenv('STUDIO_PROFILE');
if (!in_array($profile, ['rank', 'yoast'], true)) {
    exit;
}
$keys = json_decode(file_get_contents(dirname(__DIR__, 2).'/private/local.json'), true);
define('DB_NAME', 'studio_wp');
define('DB_USER', 'studio_wp');
define('DB_PASSWORD', $keys['wp']);
define('DB_HOST', '127.0.0.1:48941');
define('DB_CHARSET', 'utf8mb4');
define('DB_COLLATE', '');
$table_prefix = $profile.'_';

foreach (['AUTH_KEY', 'SECURE_AUTH_KEY', 'LOGGED_IN_KEY', 'NONCE_KEY', 'AUTH_SALT', 'SECURE_AUTH_SALT', 'LOGGED_IN_SALT', 'NONCE_SALT'] as $index => $name) {
    define($name, $keys['salt'][$index].$profile);
}
unset($keys);

define('WP_ENVIRONMENT_TYPE', 'local');
define('WP_HOME', getenv('STUDIO_URL'));
define('WP_SITEURL', getenv('STUDIO_URL'));
define('WP_DEBUG', false);
define('DISALLOW_FILE_EDIT', true);
define('DISALLOW_FILE_MODS', true);
define('WP_TEMP_DIR', getenv('TMP'));
define('WP_AUTO_UPDATE_CORE', false);
define('DISABLE_WP_CRON', true);
define('WP_MEMORY_LIMIT', '320M');
define('FS_METHOD', 'direct');
if (!defined('ABSPATH')) {
    define('ABSPATH', __DIR__.'/');
}
require_once ABSPATH.'wp-settings.php';
