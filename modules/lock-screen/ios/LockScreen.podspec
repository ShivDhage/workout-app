Pod::Spec.new do |s|
  s.name           = 'LockScreen'
  s.version        = '1.0.0'
  s.summary        = 'Lock screen workout timer and home screen widget data'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'Workout'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
