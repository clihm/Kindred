import { BadRequestException, Body, CanActivate, Controller, ExecutionContext, Injectable, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { db } from './db';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private jwt: JwtService) {}
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    try {
      req.userId = this.jwt.verify((req.headers.authorization || '').replace('Bearer ', '')).sub;
      return true;
    } catch {
      throw new UnauthorizedException('Please log in again.');
    }
  }
}

@Controller('auth')
export class AuthController {
  constructor(private jwt: JwtService) {}

  private session(user: { id: number; fullName: string }) {
    return { token: this.jwt.sign({ sub: user.id }), name: user.fullName };
  }

  @Post('register')
  async register(@Body() body: any) {
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!fullName || !email.includes('@') || password.length < 8) {
      throw new BadRequestException('Enter your name, a valid email and a password of 8 or more characters.');
    }
    if (await db.user.findUnique({ where: { email } })) {
      throw new BadRequestException('That email already has an account. Log in instead.');
    }
    const user = await db.user.create({ data: { fullName, email, passwordHash: await bcrypt.hash(password, 10) } });
    return this.session(user);
  }

  @Post('login')
  async login(@Body() body: any) {
    const email = String(body.email || '').trim().toLowerCase();
    const user = await db.user.findUnique({ where: { email } });
    if (!user?.passwordHash || !(await bcrypt.compare(String(body.password || ''), user.passwordHash))) {
      throw new UnauthorizedException('Wrong email or password.');
    }
    return this.session(user);
  }
}
