import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppointmentsController } from './appointments';
import { AuthController, AuthGuard } from './auth';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing');

@Module({
  imports: [JwtModule.register({ secret: process.env.JWT_SECRET, signOptions: { expiresIn: '1d' } })],
  controllers: [AuthController, AppointmentsController],
  providers: [AuthGuard],
})
class AppModule {}

async function start() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('api');
  app.useStaticAssets(join(__dirname, '..', '..', 'web', 'dist'));
  await app.listen(process.env.PORT || 3000, '0.0.0.0');
}
start();
