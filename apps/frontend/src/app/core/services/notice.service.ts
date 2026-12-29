import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';

export const artworkNotices = {
  'country-flag-icons': 'flags/LICENSE',
  'Soaring Symbols': 'airlines/LICENSE',
  'Soaring Symbols · Disclaimer': 'airlines/DISCLAIMER.md',
};

export const softwareNotices = {
  'Material Icons': 'icons/LICENSE',
  Angular: '/notices/frontend.txt',
  'Node.js': '/notices/node.txt',
  'Express · Zod': '/notices/backend.txt',
  'Tauri · Rust': '/notices/desktop.txt',
};

export type Notice = keyof typeof artworkNotices | keyof typeof softwareNotices;

@Injectable({ providedIn: 'root' })
export class NoticeService {
  private readonly http = inject(HttpClient);

  read(name: Notice): Observable<string> {
    const path = { ...artworkNotices, ...softwareNotices }[name];

    return this.http.get(path, { responseType: 'text' }).pipe(
      map((text) => {
        if (!text.trim() || /^\s*<!doctype html/i.test(text)) throw new Error('Invalid notice');

        return text;
      }),
    );
  }
}
