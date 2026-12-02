import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sql from 'mssql';
import type { ConnectionPool, Transaction } from 'mssql';

type SqlParameter = string | number | boolean | Date | null;
type SqlParameters = Record<string, SqlParameter>;

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private static readonly slowOperationThresholdMs = 1000;
  private poolPromise?: Promise<ConnectionPool>;

  constructor(private readonly config: ConfigService) {}

  async query<T = Record<string, unknown>>(
    statement: string,
    parameters: SqlParameters = {},
    transaction?: Transaction,
  ): Promise<T[]> {
    const poolWaitStartedAt = Date.now();
    const request = transaction
      ? new sql.Request(transaction)
      : new sql.Request(await this.getPool());
    const poolWaitMs = Date.now() - poolWaitStartedAt;
    if (poolWaitMs >= DatabaseService.slowOperationThresholdMs) {
      this.logger.warn(`SQL connection-pool wait took ${poolWaitMs} ms.`);
    }
    for (const [name, value] of Object.entries(parameters)) {
      request.input(name, value);
    }
    const queryStartedAt = Date.now();
    const sourceTable = this.getSourceTable(statement);
    let result: sql.IResult<T>;
    try {
      result = await request.query<T>(statement);
    } catch (error) {
      const queryDurationMs = Date.now() - queryStartedAt;
      if (queryDurationMs >= DatabaseService.slowOperationThresholdMs) {
        this.logger.warn(
          `SQL request for ${sourceTable} (pool checkout and query) failed after ${queryDurationMs} ms.`,
        );
      }
      throw error;
    }
    const queryDurationMs = Date.now() - queryStartedAt;
    if (queryDurationMs >= DatabaseService.slowOperationThresholdMs) {
      this.logger.warn(
        `SQL request for ${sourceTable} (pool checkout and query) took ${queryDurationMs} ms and returned ${result.recordset?.length ?? 0} rows.`,
      );
    }
    return result.recordset ?? [];
  }

  async withTransaction<T>(
    work: (transaction: Transaction) => Promise<T>,
  ): Promise<T> {
    const transaction = new sql.Transaction(await this.getPool());
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    try {
      const result = await work(transaction);
      await transaction.commit();
      return result;
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.poolPromise) {
      const pool = await this.poolPromise;
      if (pool.connected) {
        await pool.close();
      }
    }
  }

  private getPool(): Promise<ConnectionPool> {
    const activeConnection = this.poolPromise;
    if (activeConnection) {
      return activeConnection;
    }
    const pool = new sql.ConnectionPool({
      server: this.config.getOrThrow<string>('DB_SERVER'),
      port: Number(this.config.get('DB_PORT') ?? 1433),
      user: this.config.getOrThrow<string>('DB_USER'),
      password: this.config.getOrThrow<string>('DB_PASSWORD'),
      database: this.config.getOrThrow<string>('DB_NAME'),
      options: {
        encrypt: this.config.get('DB_ENCRYPT') === 'true',
        trustServerCertificate:
          this.config.get('DB_TRUST_SERVER_CERTIFICATE') !== 'false',
      },
      pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
    });
    const connectStartedAt = Date.now();
    const connecting = pool.connect().then(
      (connected) => {
        const connectDurationMs = Date.now() - connectStartedAt;
        if (connectDurationMs >= DatabaseService.slowOperationThresholdMs) {
          this.logger.warn(
            `SQL Server connection pool initialized in ${connectDurationMs} ms.`,
          );
        }
        return connected;
      },
      (error: unknown) => {
        const connectDurationMs = Date.now() - connectStartedAt;
        this.logger.error(
          `SQL Server connection pool failed after ${connectDurationMs} ms.`,
        );
        this.poolPromise = undefined;
        throw error;
      },
    );
    this.poolPromise = connecting;
    return connecting;
  }

  private getSourceTable(statement: string): string {
    const table = statement.match(/\bFROM\s+(?:\[?dbo\]?\.)?\[?([A-Za-z0-9_]+)\]?/i)?.[1];
    return table ?? 'unknown table';
  }
}
