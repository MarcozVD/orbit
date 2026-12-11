import { configuredApi } from '../src/config.ts';
import { response } from '../src/http.ts';

let handler: ReturnType<typeof configuredApi> | undefined;

export default {
  async fetch(request: Request) {
    if (!handler) {
      try {
        handler = configuredApi(process.env);
      } catch {
        console.error('orbit_cloud_configuration_error');
        return response(request, new Set(), 503, {
          code: 'internal_error',
          message: 'El servicio no está configurado.',
        });
      }
    }
    return handler(request);
  },
};
