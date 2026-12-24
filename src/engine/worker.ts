import { filterById } from '../filters/index.ts';
import type { Picture } from './picture.ts';
import type { Reply, Request } from './renderer.ts';

let picture: Picture;
const reply = (message: Reply) => postMessage(message);

addEventListener('message', ({ data }: MessageEvent<Request>) => {
  if (data.type === 'picture') {
    picture = data.picture;
    return;
  }
  try {
    reply({ job: data.job, drawing: filterById(data.filter).draw(picture, data.settings as never) });
  } catch (error) {
    reply({ job: data.job, error: String(error) });
  }
});
