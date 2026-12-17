import { Module } from '@nestjs/common';
import { FILE_SCANNER, FilesService, noScanner } from './files.service.js';

/** Files: storage abstraction, metadata and authorized access. Other modules use FilesService. */
@Module({
  providers: [FilesService, { provide: FILE_SCANNER, useValue: noScanner }],
  exports: [FilesService],
})
export class FilesModule {}
