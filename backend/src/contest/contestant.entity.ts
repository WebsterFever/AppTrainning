import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('contestants')
export class Contestant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  @Column()
  phone: string;

  @Column({ name: 'image_url' })
  imageUrl: string;

  @Column({ default: 0 })
  points: number;

  @Column({ name: 'password_hash', type: 'varchar', nullable: true, select: false })
  passwordHash: string | null;

  @Column({ name: 'session_digest', type: 'varchar', nullable: true, select: false })
  sessionDigest: string | null;

  @Column({ name: 'session_expires_at', type: 'timestamptz', nullable: true, select: false })
  sessionExpiresAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
