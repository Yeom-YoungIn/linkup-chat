import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';

import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';
import { AuthUser, JwtPayload } from './auth.types';
import { User } from './user.entity';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly jwt: JwtService,
  ) {}

  async signup(dto: SignupDto) {
    const email = dto.email.toLowerCase();
    const existing = await this.users.findOneBy({ email });
    if (existing) {
      throw new ConflictException('Email already exists');
    }

    const user = await this.users.save(
      this.users.create({
        email,
        password: await bcrypt.hash(dto.password, 12),
        nickname: dto.nickname,
      }),
    );

    return this.issueToken(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users.findOneBy({ email: dto.email.toLowerCase() });
    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.issueToken(user);
  }

  async validatePayload(payload: JwtPayload): Promise<AuthUser | null> {
    const user = await this.users.findOneBy({ id: payload.sub });
    if (!user) {
      return null;
    }

    return this.toAuthUser(user);
  }

  toAuthUser(user: User): AuthUser {
    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
    };
  }

  private issueToken(user: User) {
    const authUser = this.toAuthUser(user);
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      nickname: user.nickname,
    };

    return {
      accessToken: this.jwt.sign(payload),
      user: authUser,
    };
  }
}
