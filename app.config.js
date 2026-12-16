const staticConfig = require('./app.json').expo;

function getScheme(uri) {
  if (!uri) return null;
  try {
    const scheme = new URL(uri).protocol.replace(':', '');
    return scheme === 'http' || scheme === 'https' ? null : scheme;
  } catch {
    return null;
  }
}

module.exports = ({ config }) => {
  const configuredSchemes = [staticConfig.scheme, config.scheme].flatMap((value) =>
    Array.isArray(value) ? value : [value],
  );
  const providerRedirects = [
    process.env.EXPO_PUBLIC_GOOGLE_REDIRECT_URI,
    process.env.EXPO_PUBLIC_FACEBOOK_REDIRECT_URI,
    process.env.EXPO_PUBLIC_X_REDIRECT_URI,
  ];
  const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  const googleSignInPlugin = googleIosClientId
    ? [
        '@react-native-google-signin/google-signin',
        { iosUrlScheme: `com.googleusercontent.apps.${googleIosClientId.split('.')[0]}` },
      ]
    : '@react-native-google-signin/google-signin';
  const schemes = new Set([
    ...configuredSchemes.filter(Boolean),
    ...providerRedirects.map(getScheme).filter(Boolean),
  ]);
  const plugins = [...(config.plugins || staticConfig.plugins), googleSignInPlugin];

  return {
    ...staticConfig,
    ...config,
    scheme: [...schemes],
    plugins,
  };
};
