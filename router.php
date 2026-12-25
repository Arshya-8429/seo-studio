<?php
if (($_SERVER['HTTP_HOST'] ?? '') !== substr(getenv('STUDIO_URL'),7)) {
    http_response_code(403);
    exit;
}
$rel=rawurldecode(parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH) ?? '');
if (str_contains($rel,'..') || str_contains($rel,'\\') || preg_match('~(?:^|/)\.|^/wp-config|^/xmlrpc|^/wp-content/uploads/.*\.php~i',$rel)) {
    http_response_code(403);
    exit;
}
$file=__DIR__.'/runtime/wordpress'.$rel;
if (is_file($file) || is_dir($file)) return false;
require __DIR__.'/runtime/wordpress/index.php';
