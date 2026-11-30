import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Store } from '../stores/store.entity.js';

@Entity('contest_entries')
export class ContestEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** FK to contests.id — plain column, no object relation (avoids circular entity imports). */
  @Column()
  contestId: string;

  @ManyToOne(() => Store, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'storeId' })
  store: Store;

  @Column()
  storeId: number;

  @Column()
  manager: string;

  @Column({ type: 'int', default: 0 })
  qualifyingOrders: number;
}
