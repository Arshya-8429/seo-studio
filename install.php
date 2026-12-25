<?php
if (PHP_SAPI!=='cli') exit;
$profile=getenv('STUDIO_PROFILE');
if(!in_array($profile,['rank','yoast'],true))exit(2);
$_SERVER['HTTP_HOST']=substr(getenv('STUDIO_URL'),7);
$_SERVER['REQUEST_METHOD']='GET';
$_SERVER['SERVER_PROTOCOL']='HTTP/1.1';
$_SERVER['REQUEST_URI']='/';
$_SERVER['SERVER_NAME']='127.0.0.1';
$_SERVER['SERVER_PORT']=parse_url(getenv('STUDIO_URL'),PHP_URL_PORT);
define('WP_INSTALLING',true);
define('WP_USE_THEMES',false);
require __DIR__.'/runtime/wordpress/wp-load.php';
require_once ABSPATH.'wp-admin/includes/upgrade.php';
if(!is_blog_installed()){
  $pwd=json_decode(file_get_contents(__DIR__.'/private/local.json'),true)['login'];
  $result=wp_install($profile==='rank'?'کارگاه رنک مث':'کارگاه یوست','studio','local@seo-studio.example',false,'',$pwd,'fa_IR');
  if (is_wp_error($result) || !isset($result['user_id'])) exit(3);
}
echo 'Core ready: '.$profile.PHP_EOL;
