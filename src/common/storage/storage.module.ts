import { Global, Module } from '@nestjs/common';
import { ImageCompressorService } from './image-compressor.service';
import { StorageService } from './storage.service';

@Global()
@Module({
  providers: [ImageCompressorService, StorageService],
  exports: [ImageCompressorService, StorageService],
})
export class StorageModule {}
