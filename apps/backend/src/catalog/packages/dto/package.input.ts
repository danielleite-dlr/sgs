import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

const DECIMAL_REGEX = /^\d+(\.\d{1,2})?$/;

export class PackageServiceInput {
  @IsUUID()
  serviceId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;

  /** Teste incluso no valor do pacote, cobrado no evento (261108-n2o). */
  @IsOptional()
  @IsBoolean()
  includesTrial?: boolean;
}

export class PackageCostItemInput {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @Matches(DECIMAL_REGEX, {
    message: 'cost must be a non-negative decimal with up to 2 decimal places',
  })
  cost!: string;
}

export class CreatePackageInput {
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @Matches(DECIMAL_REGEX, {
    message: 'price must be a non-negative decimal with up to 2 decimal places',
  })
  price!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  validForDays?: number;

  @IsOptional()
  @IsString()
  depositKind?: string | null;

  @IsOptional()
  @IsString()
  depositValue?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  contractDescription?: string | null;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PackageServiceInput)
  services!: PackageServiceInput[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PackageCostItemInput)
  costItems?: PackageCostItemInput[];

  /** Inclui assistente da noiva no estúdio (09.1 D-04). */
  @IsOptional()
  @IsBoolean()
  includesBridalAssistant?: boolean;

  /** Público do pacote (quick 261217-pub): noiva | debutante | social. */
  @IsOptional()
  @IsString()
  audience?: string | null;
}

export class UpdatePackageInput {
  @IsUUID()
  id!: string;

  @IsOptional()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @Matches(DECIMAL_REGEX, {
    message: 'price must be a non-negative decimal with up to 2 decimal places',
  })
  price?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  validForDays?: number | null;

  @IsOptional()
  @IsString()
  depositKind?: string | null;

  @IsOptional()
  @IsString()
  depositValue?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  contractDescription?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PackageServiceInput)
  services?: PackageServiceInput[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PackageCostItemInput)
  costItems?: PackageCostItemInput[];

  /** Inclui assistente da noiva no estúdio (09.1 D-04). */
  @IsOptional()
  @IsBoolean()
  includesBridalAssistant?: boolean;

  /** Público do pacote (quick 261217-pub): noiva | debutante | social. */
  @IsOptional()
  @IsString()
  audience?: string | null;
}

export class SoftDeletePackageInput {
  @IsUUID()
  id!: string;
}
