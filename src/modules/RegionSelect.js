
// src/modules/RegionSelect.js
// 方言收集标注平台——区域选择器

export function RegionSelect(onChangeCallback) {
    const container = document.createElement('div');
    container.style.cssText = 'display: flex; gap: 10px; align-items: center;';

    const createSelect = (placeholder, disabled = false) => {
        const sel = document.createElement('select');
        sel.className = 'region-select';
        sel.style.cssText = 'padding: 8px 12px; border: 1px solid #d1ded7; border-radius: 6px; outline: none; min-width: 130px; background: #fff; color: #333; font-size: 14px;';
        sel.innerHTML = `<option value="">${placeholder}</option>`;
        sel.disabled = disabled;
        return sel;
    };

    // 全平台：空字符串，不传 region_id。
    const provinceSelect = createSelect('全平台');
    const citySelect = createSelect('-- 选择城市 --', true);
    const districtSelect = createSelect('-- 选择区县 --', true);

    container.appendChild(provinceSelect);
    container.appendChild(citySelect);
    container.appendChild(districtSelect);

    // 【区域代码已按后端提供的信息配置】
    // region_id 使用正式行政区划代码，不使用旧演示 ID（例如 reg_zjk）。
    // 字段对应后端：region_id、region_name、parent_id、region_level。
    //
    // 【前端静态配置】
    // 当前下拉选项由前端维护，尚未通过区域查询 API 从数据库动态读取。
    // 后端已确认：河北省 130000、张家口市 130700、下辖 16 个区县。
    //
    // 注意：万全区正式代码为 130708，不是旧代码 130707。
    const regionTree = [
        {
            region_id: '130000',
            region_name: '河北省',
            parent_id: null,
            region_level: 'province',
            children: [
                {
                    region_id: '130700',
                    region_name: '张家口市',
                    parent_id: '130000',
                    region_level: 'city',
                    children: [
                        { region_id: '130702', region_name: '桥东区', parent_id: '130700', region_level: 'district' },
                        { region_id: '130703', region_name: '桥西区', parent_id: '130700', region_level: 'district' },
                        { region_id: '130705', region_name: '宣化区', parent_id: '130700', region_level: 'district' },
                        { region_id: '130706', region_name: '下花园区', parent_id: '130700', region_level: 'district' },
                        { region_id: '130708', region_name: '万全区', parent_id: '130700', region_level: 'district' },
                        { region_id: '130709', region_name: '崇礼区', parent_id: '130700', region_level: 'district' },
                        { region_id: '130722', region_name: '张北县', parent_id: '130700', region_level: 'district' },
                        { region_id: '130723', region_name: '康保县', parent_id: '130700', region_level: 'district' },
                        { region_id: '130724', region_name: '沽源县', parent_id: '130700', region_level: 'district' },
                        { region_id: '130725', region_name: '尚义县', parent_id: '130700', region_level: 'district' },
                        { region_id: '130726', region_name: '蔚县', parent_id: '130700', region_level: 'district' },
                        { region_id: '130727', region_name: '阳原县', parent_id: '130700', region_level: 'district' },
                        { region_id: '130728', region_name: '怀安县', parent_id: '130700', region_level: 'district' },
                        { region_id: '130730', region_name: '怀来县', parent_id: '130700', region_level: 'district' },
                        { region_id: '130731', region_name: '涿鹿县', parent_id: '130700', region_level: 'district' },
                        { region_id: '130732', region_name: '赤城县', parent_id: '130700', region_level: 'district' }
                    ]
                }
            ]
        }
    ];

    // 初始化省份选项。
    regionTree.forEach(province => {
        const opt = document.createElement('option');
        opt.value = province.region_id;
        opt.textContent = province.region_name;
        provinceSelect.appendChild(opt);
    });

    // 省份变化：重新加载城市和区县。
    provinceSelect.addEventListener('change', (e) => {
        const provinceId = e.target.value;

        citySelect.innerHTML = '<option value="">-- 选择城市 --</option>';
        districtSelect.innerHTML = '<option value="">-- 选择区县 --</option>';

        districtSelect.disabled = true;

        if (!provinceId) {
            citySelect.disabled = true;
            triggerChange();
            return;
        }

        const province = regionTree.find(
            item => item.region_id === provinceId
        );

        if (!province) {
            citySelect.disabled = true;
            triggerChange();
            return;
        }

        citySelect.disabled = false;

        province.children.forEach(city => {
            const opt = document.createElement('option');
            opt.value = city.region_id;
            opt.textContent = city.region_name;
            citySelect.appendChild(opt);
        });

        triggerChange();
    });

    // 城市变化：重新加载区县。
    citySelect.addEventListener('change', (e) => {
        const cityId = e.target.value;

        districtSelect.innerHTML = '<option value="">-- 选择区县 --</option>';

        if (!cityId) {
            districtSelect.disabled = true;
            triggerChange();
            return;
        }

        const province = regionTree.find(
            item => item.region_id === provinceSelect.value
        );

        if (!province) {
            districtSelect.disabled = true;
            triggerChange();
            return;
        }

        const city = province.children.find(
            item => item.region_id === cityId
        );

        if (!city) {
            districtSelect.disabled = true;
            triggerChange();
            return;
        }

        districtSelect.disabled = false;

        city.children.forEach(district => {
            const opt = document.createElement('option');
            opt.value = district.region_id;
            opt.textContent = district.region_name;
            districtSelect.appendChild(opt);
        });

        triggerChange();
    });

    // 区县变化。
    districtSelect.addEventListener('change', triggerChange);

    // 将当前选中的最低级区域 ID 传给调用方。
    // 全平台：''
    // 河北省：130000
    // 张家口市：130700
    // 具体区县：对应的正式行政区划代码
    function triggerChange() {
        const selectedId =
            districtSelect.value ||
            citySelect.value ||
            provinceSelect.value ||
            '';

        if (typeof onChangeCallback === 'function') {
            onChangeCallback(selectedId);
        }
    }

    return { element: container };
}
