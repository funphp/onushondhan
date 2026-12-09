<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A picture placed inside a report body (see ADR-030).
 *
 * @property int $id
 * @property string $public_id
 * @property int $investigation_id
 * @property int|null $uploaded_by
 * @property string $path
 * @property string $mime
 * @property int $width
 * @property int $height
 * @property int $size_bytes
 * @property string $sha256
 */
class InvestigationImage extends Model
{
    use HasUlids;

    protected $guarded = ['id'];

    /** @return list<string> */
    public function uniqueIds(): array
    {
        return ['public_id'];
    }

    /** @return BelongsTo<Investigation, $this> */
    public function investigation(): BelongsTo
    {
        return $this->belongsTo(Investigation::class);
    }

    /** The URL stored in the report's Markdown; same for the editor, preview and public page. */
    public function url(): string
    {
        return '/api/v1/investigations/'.$this->investigation->public_id.'/images/'.$this->public_id;
    }

    /** Point report-body pictures in Markdown at the admin-panel route (staff session), for Filament. */
    public static function forAdmin(?string $markdown): ?string
    {
        if ($markdown === null) {
            return null;
        }

        return preg_replace_callback(
            '#/api/v1/investigations/(INV-\d{4}-[A-Z0-9]{4,16})/images/([0-9a-z]{26})#',
            fn (array $m) => route('admin.report-image', ['id' => $m[1], 'image' => $m[2]], false),
            $markdown,
        ) ?? $markdown;
    }
}
